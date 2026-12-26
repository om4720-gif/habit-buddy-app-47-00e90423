// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface CreateCourseInput {
  name: string;
  code?: string;
}
export interface CreateCourseOutput {
  id: string;
  name: string;
  code: string | null;
  color: string | null;
}
export function createCourse(input: CreateCourseInput): Promise<CreateCourseOutput> {
  return api.post<CreateCourseOutput>(`/api/public/ritual/university`, input);
}

export interface CreateCoursePhotoFolderInput {
  courseId: string;
  name: string;
}
export interface CreateCoursePhotoFolderOutput {
  id: string;
  name: string;
}
export function createCoursePhotoFolder(input: CreateCoursePhotoFolderInput): Promise<CreateCoursePhotoFolderOutput> {
  return api.post<CreateCoursePhotoFolderOutput>(`/api/public/ritual/photo-folders`, input);
}

export interface CreateDeadlineInput {
  courseId: string;
  title: string;
  kind: "assignment" | "quiz";
  dueDate: string;
}
export interface CreateDeadlineOutput {
  id: string;
}
export function createDeadline(input: CreateDeadlineInput): Promise<CreateDeadlineOutput> {
  return api.post<CreateDeadlineOutput>(`/api/public/ritual/deadlines`, input);
}

export interface CreateHabitInput {
  name: string;
  description?: string;
  category?: "general" | "german";
}
export interface CreateHabitOutput {
  id: string;
}
export function createHabit(input: CreateHabitInput): Promise<CreateHabitOutput> {
  return api.post<CreateHabitOutput>(`/api/public/ritual/habits`, input);
}

export interface CreateRewardInput {
  title: string;
  cost: number;
}
export interface CreateRewardOutput {
  id: string;
}
export function createReward(input: CreateRewardInput): Promise<CreateRewardOutput> {
  return api.post<CreateRewardOutput>(`/api/public/ritual/rewards`, input);
}

export interface CreateStudyItemInput {
  courseId: string;
  title: string;
  kind: "lecture" | "tutorial";
}
export interface CreateStudyItemOutput {
  id: string;
}
export function createStudyItem(input: CreateStudyItemInput): Promise<CreateStudyItemOutput> {
  return api.post<CreateStudyItemOutput>(`/api/public/ritual/study-items`, input);
}

export interface DeleteCoursePhotoInput {
  photoId: string;
}
export interface DeleteCoursePhotoOutput {
  success: boolean;
}
export function deleteCoursePhoto(input: DeleteCoursePhotoInput): Promise<DeleteCoursePhotoOutput> {
  return api.delete<DeleteCoursePhotoOutput>(`/api/public/ritual/photos` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface DeleteCoursePhotoFolderInput {
  folderId: string;
}
export interface DeleteCoursePhotoFolderOutput {
  success: boolean;
}
export function deleteCoursePhotoFolder(input: DeleteCoursePhotoFolderInput): Promise<DeleteCoursePhotoFolderOutput> {
  return api.delete<DeleteCoursePhotoFolderOutput>(`/api/public/ritual/photo-folders` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface DeleteRewardInput {
  rewardId: string;
}
export interface DeleteRewardOutput {
  success: boolean;
}
export function deleteReward(input: DeleteRewardInput): Promise<DeleteRewardOutput> {
  return api.delete<DeleteRewardOutput>(`/api/public/ritual/rewards` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetRewardsOutput {
  total: number;
  spent: number;
  balance: number;
  breakdown: {
    habits: number;
    lectures: number;
    assignments: number;
    early: number;
  };
  rewards: {
    id: string;
    title: string;
    cost: number;
  }[];
  history: {
    id: string;
    title: string;
    cost: number;
    createdAt: string;
  }[];
}
export function getRewards(): Promise<GetRewardsOutput> {
  return api.get<GetRewardsOutput>(`/api/public/ritual/rewards`);
}

export interface GetTodayInput {
  date: string;
  category?: "general" | "german";
}
export interface GetTodayOutput {
  habits: {
    id: string;
    name: string;
    description: string | null;
    category: string;
    completed: boolean;
    streak: number;
  }[];
  deadlines: {
    id: string;
    title: string;
    kind: string;
    dueDate: string;
    courseName: string | null;
  }[];
}
export function getToday(input: GetTodayInput): Promise<GetTodayOutput> {
  return api.get<GetTodayOutput>(`/api/public/ritual/today` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetUserSettingsOutput {
  agentName: string;
  habitPageName: string;
}
export function getUserSettings(): Promise<GetUserSettingsOutput> {
  return api.get<GetUserSettingsOutput>(`/api/public/ritual/settings`);
}

export interface ListCoursePhotoFoldersInput {
  courseId: string;
}
export interface ListCoursePhotoFoldersOutput {
  folders: {
    id: string;
    name: string;
  }[];
}
export function listCoursePhotoFolders(input: ListCoursePhotoFoldersInput): Promise<ListCoursePhotoFoldersOutput> {
  return api.get<ListCoursePhotoFoldersOutput>(`/api/public/ritual/photo-folders` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListCoursePhotosInput {
  courseId: string;
}
export interface ListCoursePhotosOutput {
  photos: {
    id: string;
    courseId: string;
    folderName: string | null;
    tutorialNo: number | null;
    createdAt: string;
    signedUrl: string;
  }[];
}
export function listCoursePhotos(input: ListCoursePhotosInput): Promise<ListCoursePhotosOutput> {
  return api.get<ListCoursePhotosOutput>(`/api/public/ritual/photos` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListDeadlinesOutput {
  deadlines: {
    id: string;
    courseId: string;
    courseName: string | null;
    title: string;
    kind: string;
    dueDate: string;
    completed: boolean;
  }[];
}
export function listDeadlines(): Promise<ListDeadlinesOutput> {
  return api.get<ListDeadlinesOutput>(`/api/public/ritual/deadlines`);
}

export interface ListGradeNotificationsOutput {
  grades: {
    id: string;
    courseName: string;
    courseCode: string | null;
    title: string;
    score: number;
    maxScore: number;
    receivedAt: string;
    readAt: string | null;
  }[];
}
export function listGradeNotifications(): Promise<ListGradeNotificationsOutput> {
  return api.get<ListGradeNotificationsOutput>(`/api/public/ritual/grades`);
}

export interface ListUniversityOutput {
  courses: {
    id: string;
    name: string;
    code: string | null;
    color: string | null;
    items: {
      id: string;
      courseId: string;
      title: string;
      kind: string;
      completed: boolean;
      lectureDate: string | null;
    }[];
  }[];
}
export function listUniversity(): Promise<ListUniversityOutput> {
  return api.get<ListUniversityOutput>(`/api/public/ritual/university`);
}

export interface MarkGradeReadInput {
  gradeId: string;
}
export interface MarkGradeReadOutput {
  success: boolean;
}
export function markGradeRead(input: MarkGradeReadInput): Promise<MarkGradeReadOutput> {
  return api.patch<MarkGradeReadOutput>(`/api/public/ritual/grades`, input);
}

export interface RedeemRewardInput {
  rewardId: string;
}
export interface RedeemRewardOutput {
  success: boolean;
}
export function redeemReward(input: RedeemRewardInput): Promise<RedeemRewardOutput> {
  return api.patch<RedeemRewardOutput>(`/api/public/ritual/rewards`, input);
}

export interface ToggleHabitInput {
  habitId: string;
  date: string;
  completed: boolean;
}
export interface ToggleHabitOutput {
  completed: boolean;
}
export function toggleHabit(input: ToggleHabitInput): Promise<ToggleHabitOutput> {
  return api.patch<ToggleHabitOutput>(`/api/public/ritual/habits`, input);
}

export interface ToggleStudyItemInput {
  itemId: string;
  completed: boolean;
}
export interface ToggleStudyItemOutput {
  completed: boolean;
}
export function toggleStudyItem(input: ToggleStudyItemInput): Promise<ToggleStudyItemOutput> {
  return api.patch<ToggleStudyItemOutput>(`/api/public/ritual/university`, input);
}

export interface UpdateDeadlineInput {
  deadlineId: string;
  title?: string;
  kind?: "assignment" | "quiz";
  dueDate?: string;
  completed?: boolean;
}
export interface UpdateDeadlineOutput {
  success: boolean;
}
export function updateDeadline(input: UpdateDeadlineInput): Promise<UpdateDeadlineOutput> {
  return api.patch<UpdateDeadlineOutput>(`/api/public/ritual/deadlines`, input);
}

export interface UpdateUserSettingsInput {
  agentName: string;
  habitPageName: string;
}
export interface UpdateUserSettingsOutput {
  success: boolean;
}
export function updateUserSettings(input: UpdateUserSettingsInput): Promise<UpdateUserSettingsOutput> {
  return api.patch<UpdateUserSettingsOutput>(`/api/public/ritual/settings`, input);
}

export interface UploadCoursePhotoInput {
  courseId: string;
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  folderName?: string;
  tutorialNo?: number;
}
export interface UploadCoursePhotoOutput {
  id: string;
}
export function uploadCoursePhoto(input: UploadCoursePhotoInput): Promise<UploadCoursePhotoOutput> {
  return api.post<UploadCoursePhotoOutput>(`/api/public/ritual/photos`, input);
}
