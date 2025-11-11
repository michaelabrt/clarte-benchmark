import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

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

  // Build a Node.js script that imports the function and tests it
  const argsStr = JSON.stringify(args);
  const expectedStr = JSON.stringify(expected);

  const script = `
    import { ${functionName} } from "./${modulePath}";
    const result = ${functionName}(...${argsStr});
    const expected = ${expectedStr};
    const pass = JSON.stringify(result) === JSON.stringify(expected);
    process.stdout.write(JSON.stringify({ pass, result, expected }));
    process.exit(pass ? 0 : 1);
  `;

  try {
    const output = execSync(
      `node --input-type=module -e ${JSON.stringify(script)}`,
      {
        cwd: absWorkDir,
        timeout: 15_000,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );

    return {
      name: description,
      passed: true,
      message: `${functionName}(${argsStr.slice(1, -1)}) returned expected value: ${expectedStr}`,
    };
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
}
