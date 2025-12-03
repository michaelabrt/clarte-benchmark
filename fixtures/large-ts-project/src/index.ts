/**
 * Barrel exports for the task management API.
 */

// Core types
export type {
  Task,
  TaskStatus,
  TaskPriority,
  Project,
  User,
  UserRole,
  Notification,
  NotificationType,
  NotificationChannel,
  CreateTaskDto,
  UpdateTaskDto,
  CreateProjectDto,
  UpdateProjectDto,
  CreateUserDto,
  UpdateUserDto,
  LoginDto,
  AuthToken,
  PaginationParams,
  PaginatedResult,
  TaskFilter,
  ProjectStats,
  WebhookPayload,
  RateLimitConfig,
  AppConfig,
} from "./types.js";

// Errors
export {
  AppError,
  NotFoundError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  RateLimitError,
  InvalidTransitionError,
  isOperationalError,
  toAppError,
} from "./errors.js";

// Config
export { loadConfig, getConfig, resetConfig, configSummary } from "./config.js";

// Models
export {
  createTask,
  applyTaskUpdate,
  isValidTransition,
  serializeTask,
  sortByPriority,
  filterByStatus,
  completionPercentage,
  VALID_TRANSITIONS,
} from "./models/task.js";

export {
  createProject,
  applyProjectUpdate,
  addMember,
  removeMember,
  isMember,
  computeProjectStats,
  serializeProject,
} from "./models/project.js";

export {
  createUser,
  applyUserUpdate,
  hashPassword,
  verifyPassword,
  recordLogin,
  hasMinimumRole,
  serializeUser,
  displayName,
  isEmailTaken,
} from "./models/user.js";

// Utils
export {
  formatDate,
  formatDateTime,
  parseDate,
  relativeTime,
  isPast,
  isToday,
  addDays,
  businessDaysBetween,
  startOfDay,
  endOfDay,
  formatDuration,
} from "./utils/date.js";

export {
  generateSlug,
  generateUniqueSlug,
  isValidSlug,
  truncateSlug,
  parseSlugSuffix,
} from "./utils/slug.js";

export {
  PriorityQueue,
  taskPriorityToNumber,
} from "./utils/priority-queue.js";

export {
  isValidEmail,
  validatePassword,
  sanitizeString,
  isUuidV4,
  validateCreateTask,
  validateUpdateTask,
  validateCreateProject,
  validateUpdateProject,
  validateCreateUser,
  validateUpdateUser,
  validatePagination,
  validateTaskFilter,
} from "./utils/validators.js";

// Services
export {
  createNewTask,
  getTaskById,
  updateTask,
  deleteTask,
  assignTask,
  transitionTask,
  listTasks,
  getTasksByProject,
  getTasksByAssignee,
  bulkUpdateStatus,
  addTags,
  removeTags,
  getOverdueTasks,
} from "./services/task-service.js";

export {
  createNewProject,
  getProjectById,
  getProjectBySlug,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  listProjects,
  getProjectStats,
  archiveProject,
  transferOwnership,
} from "./services/project-service.js";

export {
  registerUser,
  getUserById,
  getUserByEmail,
  updateUser as updateUserService,
  deleteUser,
  login,
  validateToken,
  logout,
  listUsers,
  deactivateUser,
  reactivateUser,
} from "./services/user-service.js";

export {
  notifyTaskAssigned,
  notifyTaskUpdated,
  notifyProjectInvite,
  notifyMention,
  getNotificationsForUser,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  getNotificationSummary,
} from "./services/notification-service.js";

// API
export { Router, matchPattern, jsonResponse, noContentResponse } from "./api/router.js";
export type { RouteHandler, Route, RequestContext, ResponseContext, HttpMethod } from "./api/router.js";

export {
  withErrorHandling,
  withAuth,
  withRateLimit,
  withLogging,
  withValidation,
  compose,
  withCors,
} from "./api/middleware.js";

// Middleware
export {
  extractBearerToken,
  authenticate,
  requireRole,
  requireOwnerOrAdmin,
  createTokenPayload,
  parseTokenPayload,
} from "./middleware/auth.js";
export type { AuthContext } from "./middleware/auth.js";

export {
  RateLimiter,
  createDefaultRateLimiter,
  createAuthRateLimiter,
} from "./middleware/rate-limit.js";

export {
  serializeError,
  logError,
  handleError,
  getStatusCode,
  getSafeMessage,
  generateRequestId,
  formatErrorDebug,
} from "./middleware/error-handler.js";
export type { ErrorResponse } from "./middleware/error-handler.js";
