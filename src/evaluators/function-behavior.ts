import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

interface PropertyCheck {
  /** JavaScript expression that generates args array, receives `i` (0-based index) */
  generator: string;
  /** JavaScript expression that validates result given args, receives `result` and `args` */
  validator: string;
  /** Number of random test cases to generate (default: 5) */
  count?: number;
}

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const modulePath = params["module"] as string;
  const functionName = params["function"] as string;
  const args = params["args"] as unknown[];
  const expected = params["expected"];
  const description =
    (params["description"] as string) ??
    `function-behavior: ${functionName}(${JSON.stringify(args).slice(1, -1)}) === ${JSON.stringify(expected)}`;

  const absWorkDir = resolve(workDir);
  const dateArgIndices = (params["dateArgs"] as number[] | undefined) ?? [];

  // Build a Node.js script that imports the function and tests it
  const argsStr = JSON.stringify(args);
  const expectedStr = JSON.stringify(expected);

  // Generate code to convert Date-marker args: { __date: "..." } → new Date("...")
  const dateConversion = dateArgIndices.length > 0
    ? `for (const idx of ${JSON.stringify(dateArgIndices)}) {
        if (parsedArgs[idx] && typeof parsedArgs[idx] === "object" && parsedArgs[idx].__date) {
          parsedArgs[idx] = new Date(parsedArgs[idx].__date);
        }
      }`
    : "";

  const script = `
    import { ${functionName} } from "./${modulePath}";
    const parsedArgs = ${argsStr};
    ${dateConversion}
    const result = ${functionName}(...parsedArgs);
    const expected = ${expectedStr};
    const pass = JSON.stringify(result) === JSON.stringify(expected);
    process.stdout.write(JSON.stringify({ pass, result, expected }));
    process.exit(pass ? 0 : 1);
  `;

  try {
    execSync(
      `node --input-type=module -e ${JSON.stringify(script)}`,
      {
        cwd: absWorkDir,
        timeout: 15_000,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
  } catch (err) {
    const execErr = err as { stdout?: string; stderr?: string };
    let message: string;

    try {
      const data = JSON.parse(execErr.stdout ?? "{}");
      message = `${functionName}(${argsStr.slice(1, -1)}) returned ${JSON.stringify(data.result)}, expected ${expectedStr}`;
    } catch {
      const stderr = (execErr.stderr ?? "").slice(0, 500);
      message = `Failed to execute ${functionName}: ${stderr}`;
    }

    return {
      name: description,
      passed: false,
      message,
    };
  }

  // Run property-based checks if configured
  const propertyChecks = params["propertyChecks"] as PropertyCheck[] | undefined;
  if (propertyChecks && propertyChecks.length > 0) {
    for (const check of propertyChecks) {
      const count = check.count ?? 5;
      const propScript = `
        import { ${functionName} } from "./${modulePath}";
        const failures = [];
        for (let i = 0; i < ${count}; i++) {
          const args = (${check.generator})(i);
          const result = ${functionName}(...args);
          const valid = (${check.validator})(result, args);
          if (!valid) failures.push({ args, result });
        }
        process.stdout.write(JSON.stringify({ pass: failures.length === 0, failures }));
        process.exit(failures.length === 0 ? 0 : 1);
      `;

      try {
        execSync(
          `node --input-type=module -e ${JSON.stringify(propScript)}`,
          {
            cwd: absWorkDir,
            timeout: 15_000,
            encoding: "utf-8",
            stdio: ["pipe", "pipe", "pipe"],
          },
        );
      } catch (err) {
        const execErr = err as { stdout?: string; stderr?: string };
        let message: string;
        try {
          const data = JSON.parse(execErr.stdout ?? "{}");
          message = `Property check failed: ${JSON.stringify(data.failures?.[0])}`;
        } catch {
          message = `Property check execution failed: ${(execErr.stderr ?? "").slice(0, 300)}`;
        }
        return { name: description, passed: false, message };
      }
    }
  }

  return {
    name: description,
    passed: true,
    message: `${functionName}(${argsStr.slice(1, -1)}) returned expected value: ${expectedStr}`,
  };
}
