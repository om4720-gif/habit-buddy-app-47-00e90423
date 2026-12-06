import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Boxes,
  CalendarCheck,
  Check,
  ChevronDown,
  FileUp,
  FilePen,
  FlaskConical,
  GraduationCap,
  ListChecks,
  type LucideIcon,
  Pencil,
  Plus,
  Presentation,
  ScanText,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
  Trophy,
} from "lucide-react";

import {
  listUnsortedGrades,
  removeUnsortedGrade,
  connectGradeFeed,
  disconnectGradeFeed,
  getGradeFeedStatus,
  syncGradeFeedNow,
} from "@/lib/grade-feed.functions";
import {
  createGradeItem,
  deleteGradeItem,
  getCourseGradeSettings,
  getGradeItems,
  saveCourseGradeSettings,
  updateGradeItem,
} from "@/lib/grades.functions";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImportGrades } from "@/components/ImportGrades";
import { UnsortedGrades, type UnsortedRow } from "@/components/UnsortedGrades";
import { ScrollPad } from "@/components/ScrollPad";
import { courseColor, gradeColor, scaleColor } from "@/lib/grade-colors";
import { TargetSimulator } from "@/components/TargetSimulator";
import { WeightsImport } from "@/components/WeightsImport";
import { checkWeights, type WeightRow } from "@/lib/weights";
import { Input } from "@/components/ui/input";
type Course = { id: string; name: string; code: string | null; color: string | null };
type GradeItem = {
  id: string;
  course_id: string;
  title: string;
  score: number | null;
  max_score: number;
  weight: number;
  is_final: boolean;
  marks?: GradeMark[];
  best_count?: number | null;
  expected_count?: number | null;
};
type GradeMark = {
  id: string;
  name: string;
  score: number | null;
  max_score: number;
  counts_for?: string;
};
type CourseGradeSettings = {
  course_id: string;
  credit_hours: number;
  grade_cutoffs: Record<string, { minimum: number; gpaStart: number; gpaEnd: number }>;
};
type GradeForm = {
  title: string;
  score: string;
  maxScore: string;
  weight: string;
  isFinal: boolean;
  bestCount: string;
  expectedCount: string;
  marks: { id: string; name: string; score: string; maxScore: string; countsFor: string }[];
};
type GradeCutoff = { label: string; minimum: string; gpaStart: string; gpaEnd: string };

const emptyForm: GradeForm = {
  title: "",
  score: "",
  maxScore: "100",
  weight: "",
  isFinal: false,
  bestCount: "",
  expectedCount: "",
  marks: [],
};
const defaultCutoffs: GradeCutoff[] = [
  { label: "A+", minimum: "94", gpaStart: "0.99", gpaEnd: "0.7" },
  { label: "A", minimum: "90", gpaStart: "1.29", gpaEnd: "1.0" },
  { label: "A-", minimum: "86", gpaStart: "1.69", gpaEnd: "1.3" },
  { label: "B+", minimum: "82", gpaStart: "1.99", gpaEnd: "1.7" },
  { label: "B", minimum: "78", gpaStart: "2.29", gpaEnd: "2.0" },
  { label: "B-", minimum: "74", gpaStart: "2.69", gpaEnd: "2.3" },
  { label: "C+", minimum: "70", gpaStart: "2.99", gpaEnd: "2.7" },
  { label: "C", minimum: "65", gpaStart: "3.29", gpaEnd: "3.0" },
  { label: "C-", minimum: "60", gpaStart: "3.69", gpaEnd: "3.3" },
  { label: "D+", minimum: "55", gpaStart: "3.99", gpaEnd: "3.7" },
  { label: "D", minimum: "50", gpaStart: "4.99", gpaEnd: "4.0" },
  { label: "F", minimum: "0", gpaStart: "5.0", gpaEnd: "5.0" },
];
const percent = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
type GradeBand = { label: string; minimum: number; gpaStart: number; gpaEnd: number };

function itemProgress(item: GradeItem) {
  if (item.score !== null) {
    const ratio = item.max_score > 0 ? item.score / item.max_score : 0;
    return { markedWeight: item.weight, earnedWeight: item.weight * ratio, ratio };
  }

  const marks = (item.marks ?? []).filter(
    (mark) => mark.score !== null && mark.counts_for !== "exclude" && mark.max_score > 0,
  );
  if (marks.length === 0) return { markedWeight: 0, earnedWeight: 0, ratio: null };

  const bestCount = Math.max(1, item.best_count ?? item.expected_count ?? marks.length);
  const selected = marks
    .slice()
    .sort((a, b) => (b.score ?? 0) / b.max_score - (a.score ?? 0) / a.max_score)
    .slice(0, bestCount);
  const coverage = Math.min(1, selected.length / bestCount);
  const ratio =
    selected.reduce((sum, mark) => sum + (mark.score ?? 0) / mark.max_score, 0) / selected.length;
  const markedWeight = item.weight * coverage;
  return { markedWeight, earnedWeight: markedWeight * ratio, ratio };
}

function gpaForGrade(average: number, bands: GradeBand[]) {
  const index = bands.findIndex((band) => average >= band.minimum);
  if (index < 0) return null;
  const band = bands[index]!;
  const upperBound = index === 0 ? 100 : bands[index - 1]!.minimum - 0.1;
  const progress =
    upperBound <= band.minimum
      ? 1
      : Math.max(0, Math.min(1, (average - band.minimum) / (upperBound - band.minimum)));
  return band.gpaStart + (band.gpaEnd - band.gpaStart) * progress;
}

function readCutoffs(value: unknown): GradeCutoff[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaultCutoffs;
  const rows = Object.entries(value).flatMap(([label, cutoff]) => {
    if (!cutoff || typeof cutoff !== "object" || Array.isArray(cutoff)) return [];
    const values = cutoff as { minimum?: unknown; gpaStart?: unknown; gpaEnd?: unknown };
    if (
      typeof values.minimum !== "number" ||
      typeof values.gpaStart !== "number" ||
      typeof values.gpaEnd !== "number"
    )
      return [];
    return [
      {
        label,
        minimum: String(values.minimum),
        gpaStart: String(values.gpaStart),
        gpaEnd: String(values.gpaEnd),
      },
    ];
  });
  return rows.length ? rows : defaultCutoffs;
}

const LOCAL_GRADES_KEY = "habit-buddy:course-grades:v1";

function readLocalGrades(): { items: GradeItem[]; settings: CourseGradeSettings[] } {
  try {
    const raw = localStorage.getItem(LOCAL_GRADES_KEY);
    if (!raw) return { items: [], settings: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { items: [], settings: [] };
    const data = parsed as { items?: unknown; settings?: unknown };
    return {
      items: Array.isArray(data.items) ? (data.items as GradeItem[]) : [],
      settings: Array.isArray(data.settings) ? (data.settings as CourseGradeSettings[]) : [],
    };
  } catch {
    return { items: [], settings: [] };
  }
}

export function GradesSection({ courses }: { courses: Course[] }) {
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id ?? "");
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<GradeItem | null>(null);
  const [form, setForm] = useState<GradeForm>(emptyForm);
  const [cutoffForm, setCutoffForm] = useState<GradeCutoff[]>(defaultCutoffs);
  const [creditHours, setCreditHours] = useState("3");
  const [gradeItems, setGradeItems] = useState<GradeItem[]>([]);
  const [gradeSettings, setGradeSettings] = useState<CourseGradeSettings[]>([]);
  const [importCourseId, setImportCourseId] = useState<string | null>(null);
  const [gradeFileOpen, setGradeFileOpen] = useState(false);
  const [openDetails, setOpenDetails] = useState<Set<string>>(() => new Set());
  const [feedUrl, setFeedUrl] = useState("");
  const listUnsortedFn = useServerFn(listUnsortedGrades);
  const removeUnsortedFn = useServerFn(removeUnsortedGrade);
  const { data: unsortedRows = [], refetch: refetchUnsorted } = useQuery({
    queryKey: ["unsorted-grades"],
    queryFn: () => listUnsortedFn(),
  });
  const [feedKey, setFeedKey] = useState("");
  const connectFeedFn = useServerFn(connectGradeFeed);
  const disconnectFeedFn = useServerFn(disconnectGradeFeed);
  const feedStatusFn = useServerFn(getGradeFeedStatus);
  const syncFeedFn = useServerFn(syncGradeFeedNow);
  const { data: feed, refetch: refetchFeed } = useQuery({
    queryKey: ["grade-feed-status"],
    queryFn: () => feedStatusFn(),
    retry: false,
  });

  // Check the connected link when the Grades page opens (at most every 10 minutes), so new grades
  // appear without pressing Check now.
  useEffect(() => {
    if (!feed) return;
    const last = feed.last_checked_at ? new Date(feed.last_checked_at).getTime() : 0;
    if (Date.now() - last < 10 * 60_000) return;
    void (async () => {
      try {
        await syncFeedFn();
      } catch {
        /* the status on the card shows any problem */
      }
      await refetchFeed();
      await queryClient.invalidateQueries({ queryKey: ["grade-items"] });
      await queryClient.invalidateQueries({ queryKey: ["unsorted-grades"] });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed?.last_checked_at]);

  const queryClient = useQueryClient();
  const fetchItems = useServerFn(getGradeItems);
  const fetchSettings = useServerFn(getCourseGradeSettings);
  const createItemFn = useServerFn(createGradeItem);
  const updateItemFn = useServerFn(updateGradeItem);
  const deleteItemFn = useServerFn(deleteGradeItem);
  const saveSettingsFn = useServerFn(saveCourseGradeSettings);

  const { data: remoteItems, isPending: itemsPending } = useQuery({
    queryKey: ["grade-items"],
    queryFn: () => fetchItems({ data: {} }),
  });
  const { data: remoteSettings } = useQuery({
    queryKey: ["grade-settings"],
    queryFn: () => fetchSettings({ data: {} }),
  });

  useEffect(() => {
    if (!remoteItems) return;
    setGradeItems(
      remoteItems.map((row) => ({
        id: row.id,
        course_id: row.course_id,
        title: row.title,
        score: row.score === null ? null : Number(row.score),
        max_score: Number(row.max_score),
        weight: Number(row.weight),
        is_final: row.is_final,
        marks: Array.isArray(row.marks) ? (row.marks as unknown as GradeMark[]) : [],
        best_count: row.best_count,
        expected_count: row.expected_count,
      })),
    );
  }, [remoteItems]);

  useEffect(() => {
    if (!remoteSettings) return;
    setGradeSettings(
      remoteSettings.map((row) => ({
        course_id: row.course_id,
        credit_hours: Number(row.credit_hours),
        grade_cutoffs: row.grade_cutoffs as unknown as CourseGradeSettings["grade_cutoffs"],
      })),
    );
  }, [remoteSettings]);

  // One-time move: grades saved in this browser before the database switch are copied to the account.
  useEffect(() => {
    if (itemsPending || !remoteItems || remoteItems.length > 0) return;
    const saved = readLocalGrades();
    if (saved.items.length === 0 && saved.settings.length === 0) return;
    void syncToServer([], saved.items, [], saved.settings).then(() => {
      try {
        localStorage.removeItem(LOCAL_GRADES_KEY);
      } catch {
        /* storage unavailable: nothing to clean up */
      }
      toast.success("Your saved grades were moved to your account.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsPending, remoteItems]);

  /** Saves weights from the import dialog. Returns an error message, or null when saved. */
  function importWeights(courseId: string, rows: WeightRow[], creditHours: number | null): string | null {
    const current = gradeItems.filter((item) => item.course_id === courseId);
    const problem = checkWeights(rows, current);
    if (problem) return problem;
    const created: GradeItem[] = rows.map((row) => ({
      id: crypto.randomUUID(),
      course_id: courseId,
      title: row.title,
      score: null,
      max_score: 100,
      weight: row.weight,
      is_final: row.isFinal,
      marks: [],
      best_count: row.bestCount ?? null,
      expected_count: row.expectedCount ?? null,
    }));
    let nextSettings = gradeSettings;
    if (creditHours !== null && creditHours > 0 && creditHours <= 30) {
      const hasSettings = gradeSettings.some((setting) => setting.course_id === courseId);
      nextSettings = hasSettings
        ? gradeSettings.map((setting) =>
            setting.course_id === courseId ? { ...setting, credit_hours: creditHours } : setting,
          )
        : [
            ...gradeSettings,
            {
              course_id: courseId,
              credit_hours: creditHours,
              grade_cutoffs: Object.fromEntries(
                defaultCutoffs.map((item) => [
                  item.label,
                  { minimum: Number(item.minimum), gpaStart: Number(item.gpaStart), gpaEnd: Number(item.gpaEnd) },
                ]),
              ),
            },
          ];
    }
    persistLocalGrades([...gradeItems, ...created], nextSettings);
    return null;
  }

  function persistLocalGrades(items: GradeItem[], settings: CourseGradeSettings[]) {
    const previousItems = gradeItems;
    const previousSettings = gradeSettings;
    setGradeItems(items);
    setGradeSettings(settings);
    void syncToServer(previousItems, items, previousSettings, settings);
  }

  /** Writes only what changed to the database, then refreshes the page from it. */
  async function syncToServer(
    previousItems: GradeItem[],
    nextItems: GradeItem[],
    previousSettings: CourseGradeSettings[],
    nextSettings: CourseGradeSettings[],
  ) {
    try {
      const nextIds = new Set(nextItems.map((item) => item.id));
      for (const item of previousItems) {
        if (!nextIds.has(item.id)) await deleteItemFn({ data: { gradeItemId: item.id } });
      }
      const previousById = new Map(previousItems.map((item) => [item.id, item]));
      for (const item of nextItems) {
        const payload = {
          courseId: item.course_id,
          title: item.title,
          score: item.score,
          maxScore: item.max_score,
          weight: item.weight,
          isFinal: item.is_final,
          marks: (item.marks ?? []).map((mark) => ({
            id: mark.id,
            name: mark.name,
            score: mark.score,
            max_score: mark.max_score,
            counts_for: String(mark.counts_for),
          })),
          bestCount: item.best_count ?? null,
          expectedCount: item.expected_count ?? null,
        };
        const before = previousById.get(item.id);
        if (!before) await createItemFn({ data: { ...payload, id: item.id } });
        else if (JSON.stringify(before) !== JSON.stringify(item))
          await updateItemFn({ data: { ...payload, gradeItemId: item.id } });
      }
      for (const setting of nextSettings) {
        const before = previousSettings.find((s) => s.course_id === setting.course_id);
        if (!before || JSON.stringify(before) !== JSON.stringify(setting))
          await saveSettingsFn({
            data: {
              courseId: setting.course_id,
              creditHours: setting.credit_hours,
              gradeCutoffs: setting.grade_cutoffs,
            },
          });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the grades. Try again.");
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["grade-items"] });
      await queryClient.invalidateQueries({ queryKey: ["grade-settings"] });
    }
  }

  function updateGradeSettings(
    courseId: string,
    update: Partial<Omit<CourseGradeSettings, "course_id">>,
  ) {
    const existing = gradeSettings.find((setting) => setting.course_id === courseId);
    const next: CourseGradeSettings = {
      course_id: courseId,
      credit_hours: existing?.credit_hours ?? 3,
      grade_cutoffs:
        existing?.grade_cutoffs ??
        Object.fromEntries(
          defaultCutoffs.map((item) => [
            item.label,
            {
              minimum: Number(item.minimum),
              gpaStart: Number(item.gpaStart),
              gpaEnd: Number(item.gpaEnd),
            },
          ]),
        ),
      ...update,
    };
    persistLocalGrades(gradeItems, [
      ...gradeSettings.filter((setting) => setting.course_id !== courseId),
      next,
    ]);
  }

  useEffect(() => {
    if (!courses.some((course) => course.id === selectedCourseId))
      setSelectedCourseId(courses[0]?.id ?? "");
  }, [courses, selectedCourseId]);

  useEffect(() => {
    const currentSettings = gradeSettings.find((setting) => setting.course_id === selectedCourseId);
    setCutoffForm(readCutoffs(currentSettings?.grade_cutoffs));
    setCreditHours(String(currentSettings?.credit_hours ?? 3));
  }, [gradeSettings, selectedCourseId]);

  const selectedCourse = courses.find((item) => item.id === selectedCourseId);
  const courseGradeItems = gradeItems.filter((item) => item.course_id === selectedCourseId);
  const orderedItems = courseGradeItems
    .slice()
    .sort((a, b) => Number(b.is_final) - Number(a.is_final));
  const totalWeight = courseGradeItems.reduce((sum, item) => sum + item.weight, 0);

  const courseSummaries = courses.map((item) => {
    const items = gradeItems.filter((grade) => grade.course_id === item.id);
    const progress = items.map(itemProgress);
    const weight = progress.reduce((sum, grade) => sum + grade.markedWeight, 0);
    const earned = progress.reduce((sum, grade) => sum + grade.earnedWeight, 0);
    const average = weight > 0 ? (earned / weight) * 100 : null;
    const settings = gradeSettings.find((setting) => setting.course_id === item.id);
    const bands = readCutoffs(settings?.grade_cutoffs)
      .map((cutoff) => ({
        ...cutoff,
        minimum: Number(cutoff.minimum),
        gpaStart: Number(cutoff.gpaStart),
        gpaEnd: Number(cutoff.gpaEnd),
      }))
      .sort((a, b) => b.minimum - a.minimum);
    return {
      credits: settings?.credit_hours ?? 3,
      gpaPoints: average === null ? null : gpaForGrade(average, bands),
    };
  });
  const gpaCourses = courseSummaries.filter((summary) => summary.gpaPoints !== null);
  const gpaCredits = gpaCourses.reduce((sum, summary) => sum + summary.credits, 0);
  const gpaSoFar =
    gpaCredits > 0
      ? gpaCourses.reduce((sum, summary) => sum + summary.credits * (summary.gpaPoints ?? 0), 0) /
        gpaCredits
      : null;
  const totalCredits = courses.reduce(
    (sum, item) =>
      sum + (gradeSettings.find((setting) => setting.course_id === item.id)?.credit_hours ?? 3),
    0,
  );

  function neededOnRemaining(minimum: number, earned: number, remaining: number) {
    if (remaining <= 0) return null;
    return ((minimum - earned) / remaining) * 100;
  }

  function openNewItem() {
    setSchemeOpen(false);
    setEditingItem(null);
    setForm(emptyForm);
    setFormOpen(true);
  }

  function openEditItem(item: GradeItem) {
    setSchemeOpen(false);
    setEditingItem(item);
    setForm({
      title: item.title,
      score: item.score === null ? "" : String(item.score),
      maxScore: String(item.max_score),
      weight: String(item.weight),
      isFinal: item.is_final,
      bestCount: item.best_count ? String(item.best_count) : "",
      expectedCount: item.expected_count ? String(item.expected_count) : "",
      marks: (item.marks ?? []).map((mark) => ({
        id: mark.id,
        name: mark.name,
        score: mark.score === null ? "" : String(mark.score),
        maxScore: String(mark.max_score),
        countsFor: mark.counts_for ?? "here",
      })),
    });
    setFormOpen(true);
  }

  async function handleSaveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourseId) return;
    const title = form.title.trim();
    const score = form.score === "" ? null : Number(form.score);
    const maxScore = Number(form.maxScore);
    const weight = Number(form.weight);
    const bestCount = form.bestCount === "" ? null : Number(form.bestCount);
    const expectedCount = form.expectedCount === "" ? null : Number(form.expectedCount);
    const marks: GradeMark[] = form.marks.map((mark) => ({
      id: mark.id,
      name: mark.name.trim() || "Mark",
      score: mark.score === "" ? null : Number(mark.score),
      max_score: Number(mark.maxScore),
      counts_for: mark.countsFor,
    }));
    const courseItems = gradeItems.filter((item) => item.course_id === selectedCourseId);
    try {
      if (!title || !Number.isFinite(weight) || weight <= 0 || weight > 100)
        throw new Error("Enter an assessment name and a weight from 0.1% to 100%.");
      if (score !== null && (!Number.isFinite(maxScore) || maxScore <= 0))
        throw new Error("Maximum score must be greater than 0.");
      if (score !== null && (!Number.isFinite(score) || score < 0 || score > maxScore))
        throw new Error("Score must be between 0 and the maximum score.");
      if (
        form.marks.some((mark) => {
          const markScore = mark.score === "" ? null : Number(mark.score);
          const markMax = Number(mark.maxScore);
          return (
            !Number.isFinite(markMax) ||
            markMax <= 0 ||
            (markScore !== null &&
              (!Number.isFinite(markScore) || markScore < 0 || markScore > markMax))
          );
        })
      )
        throw new Error("Each mark must be between 0 and its maximum score.");
      if (bestCount !== null && (!Number.isInteger(bestCount) || bestCount < 1))
        throw new Error("Counts the best must be a whole number greater than zero.");
      if (
        expectedCount !== null &&
        (!Number.isInteger(expectedCount) ||
          expectedCount < 1 ||
          (bestCount !== null && expectedCount < bestCount))
      )
        throw new Error("Out of how many must be at least the best count.");
      if (
        courseItems.some(
          (item) => item.id !== editingItem?.id && item.title.toLowerCase() === title.toLowerCase(),
        )
      )
        throw new Error("This assessment already exists in the grading scheme.");
      if (form.isFinal && courseItems.some((item) => item.id !== editingItem?.id && item.is_final))
        throw new Error("This course already has a final exam component.");
      const otherWeight = courseItems
        .filter((item) => item.id !== editingItem?.id)
        .reduce((sum, item) => sum + item.weight, 0);
      if (otherWeight + weight > 100.0001)
        throw new Error("Course grade weights cannot add up to more than 100%.");

      const item: GradeItem = {
        id: editingItem?.id ?? crypto.randomUUID(),
        course_id: selectedCourseId,
        title,
        score,
        max_score: score === null ? maxScore || 100 : maxScore,
        weight,
        is_final: form.isFinal,
        marks: marks.filter((mark) => mark.counts_for === "here" || mark.counts_for === "exclude"),
        best_count: bestCount,
        expected_count: expectedCount,
      };
      const movedMarks = marks.filter(
        (mark) => mark.counts_for !== "here" && mark.counts_for !== "exclude",
      );
      const movedItems = new Map<string, GradeItem>();
      for (const mark of movedMarks) {
        const destination = courseItems.find((candidate) => candidate.id === mark.counts_for);
        if (!destination) throw new Error("Choose a valid assessment for each moved mark.");
        const current = movedItems.get(destination.id) ?? destination;
        const destinationMarks = current.marks ?? [];
        const oldTotal: GradeMark[] =
          current.score === null
            ? []
            : [
                {
                  id: crypto.randomUUID(),
                  name: current.title,
                  score: current.score,
                  max_score: current.max_score,
                },
              ];
        movedItems.set(destination.id, {
          ...current,
          score: null,
          marks: [
            ...destinationMarks,
            ...oldTotal,
            {
              id: mark.id,
              name: mark.name,
              score: mark.score,
              max_score: mark.max_score,
              counts_for: "here",
            },
          ],
        });
      }
      persistLocalGrades(
        [
          ...gradeItems.filter(
            (existing) => existing.id !== item.id && !movedItems.has(existing.id),
          ),
          item,
          ...movedItems.values(),
        ],
        gradeSettings,
      );
      setFormOpen(false);
      toast.success(editingItem ? "Grading component updated" : "Grading component added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the grading component");
    }
  }

  async function handleDeleteItem(item: GradeItem) {
    if (!window.confirm(`Remove ${item.title} from this course grading scheme?`)) return;
    try {
      persistLocalGrades(
        gradeItems.filter((grade) => grade.id !== item.id),
        gradeSettings,
      );
      toast.success("Grading component removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the component");
    }
  }

  async function handleSaveCutoffs(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourseId) return;
    const cutoffs: Record<string, { minimum: number; gpaStart: number; gpaEnd: number }> = {};
    for (const { label, minimum, gpaStart, gpaEnd } of cutoffForm) {
      const normalizedLabel = label.trim();
      const value = Number(minimum);
      const start = Number(gpaStart);
      const end = Number(gpaEnd);
      if (
        !normalizedLabel ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100 ||
        !Number.isFinite(start) ||
        start < 0 ||
        start > 5 ||
        !Number.isFinite(end) ||
        end < 0 ||
        end > 5
      ) {
        toast.error("Enter a grade label, cutoff from 0 to 100, and GPA endpoints from 0 to 5.");
        return;
      }
      if (normalizedLabel in cutoffs) {
        toast.error("Grade labels must be unique.");
        return;
      }
      cutoffs[normalizedLabel] = { minimum: value, gpaStart: start, gpaEnd: end };
    }
    const parsedCreditHours = Number(creditHours);
    if (!Number.isFinite(parsedCreditHours) || parsedCreditHours <= 0 || parsedCreditHours > 30) {
      toast.error("Credit hours must be more than 0 and no more than 30.");
      return;
    }
    try {
      updateGradeSettings(selectedCourseId, {
        credit_hours: parsedCreditHours,
        grade_cutoffs: cutoffs,
      });
      toast.success("Grading cutoffs saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save grade cutoffs");
    }
  }

  // Per-course numbers: the same calculations as before, gathered once so the layout can use them.
  const courseCards = courses.map((course) => {
    const items = gradeItems
      .filter((grade) => grade.course_id === course.id)
      .sort((a, b) => Number(b.is_final) - Number(a.is_final));
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    const itemProgressRows = items.map(itemProgress);
    const markedWeight = itemProgressRows.reduce((sum, item) => sum + item.markedWeight, 0);
    const earned = itemProgressRows.reduce((sum, item) => sum + item.earnedWeight, 0);
    const average = markedWeight > 0 ? (earned / markedWeight) * 100 : null;
    const remaining = Math.max(0, totalWeight - markedWeight);
    // Coursework is everything except the final exam, so the final never counts toward it.
    const courseworkItems = items.filter((item) => !item.is_final);
    const finalWeight = items.filter((item) => item.is_final).reduce((sum, item) => sum + item.weight, 0);
    // Coursework total is 100% minus the final's percentage (not the sum of the other items).
    const courseworkWeight = finalWeight > 0 ? Math.max(0, 100 - finalWeight) : courseworkItems.reduce((sum, item) => sum + item.weight, 0);
    const courseworkRows = courseworkItems.map(itemProgress);
    const courseworkEarned = courseworkRows.reduce((sum, row) => sum + row.earnedWeight, 0);
    const courseworkMarked = courseworkRows.reduce((sum, row) => sum + row.markedWeight, 0);
    const courseworkAverage = courseworkMarked > 0 ? (courseworkEarned / courseworkMarked) * 100 : null;
    const settings = gradeSettings.find((setting) => setting.course_id === course.id);
    const bands = readCutoffs(settings?.grade_cutoffs)
      .map((cutoff) => ({
        ...cutoff,
        minimum: Number(cutoff.minimum),
        gpaStart: Number(cutoff.gpaStart),
        gpaEnd: Number(cutoff.gpaEnd),
      }))
      .sort((a, b) => b.minimum - a.minimum);
    const letter =
      average === null
        ? null
        : (bands.find((band) => average >= band.minimum)?.label ?? "Below scale");
    const points = average === null ? null : gpaForGrade(average, bands);
    const final = items.some((item) => item.is_final);
    return {
      course,
      color: courseColor(course.id),
      items,
      totalWeight,
      markedWeight,
      earned,
      average,
      remaining,
      finalWeight,
      courseworkWeight,
      courseworkEarned,
      courseworkMarked,
      courseworkAverage,
      settings,
      bands,
      letter,
      points,
      final,
    };
  });
  const bestCard = courseCards
    .filter((card) => card.average !== null)
    .sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0];
  const gradedCourses = courseCards.filter((card) => card.average !== null).length;

  function toggleDetails(courseId: string) {
    setOpenDetails((current) => {
      const next = new Set(current);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      return next;
    });
  }

  return (
    <section className="space-y-5">
      {/* ── Semester at a glance ─────────────────────────────── */}
      <div
        className="relative overflow-hidden rounded-[2rem] p-5 text-white shadow-xl sm:p-6"
        style={{
          background: `radial-gradient(60% 55% at 12% 0%, rgba(200,241,53,.30), transparent 62%),
            radial-gradient(55% 50% at 100% 35%, ${courseCards[0] ? `color-mix(in oklab, ${courseCards[0].color} 45%, transparent)` : "transparent"}, transparent 65%),
            radial-gradient(70% 60% at 45% 125%, rgba(200,241,53,.18), transparent 60%), #0a0c09`,
        }}
      >
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/55">Course grades</p>
            <h2 className="mt-1 font-display text-2xl font-medium sm:text-3xl">Your semester</h2>
          </div>
          <button
            type="button"
            onClick={() => setGradeFileOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur transition hover:bg-white/20"
          >
            <FileUp className="size-3.5" />
            Import grades
          </button>
        </div>

        <div className="relative mt-5 flex flex-wrap items-center gap-5 sm:gap-8">
          <ScoreRing
            size={128}
            stroke={10}
            value={gpaSoFar === null ? null : (5 - gpaSoFar) / (5 - 0.7)}
            color={LIME}
          >
            <span className="font-display text-3xl font-semibold tabular-nums">
              {gpaSoFar === null ? "—" : gpaSoFar.toFixed(2)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">GPA so far</span>
          </ScoreRing>

          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
            <GlassStat label="Courses" value={String(courses.length)} hint={`${gradedCourses} graded`} />
            <GlassStat label="Credit hours" value={String(totalCredits)} hint={`${gpaCredits} in GPA`} />
            <GlassStat
              label="Top course"
              value={bestCard?.letter ?? "—"}
              valueColor={bestCard?.letter ? LIME : undefined}
              hint={bestCard ? bestCard.course.code || bestCard.course.name : "No grades yet"}
              className="col-span-2 sm:col-span-1"
            />
          </dl>
        </div>

        {courseCards.length > 0 && (
          <div className="relative -mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {courseCards.map((card) => (
              <a
                key={card.course.id}
                href={`#grades-${card.course.id}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-white/12 bg-white/8 py-1.5 pl-2 pr-3 text-xs font-semibold backdrop-blur transition hover:bg-white/15"
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: card.color }} />
                <span className="max-w-[9rem] truncate">{card.course.code || card.course.name}</span>
                <span className="tabular-nums" style={{ color: glow(card.average) }}>
                  {card.average === null ? "—" : percent(card.average)}
                </span>
              </a>
            ))}
          </div>
        )}
      </div>

      <ImportGrades
        open={gradeFileOpen}
        onOpenChange={setGradeFileOpen}
        courses={courses}
        items={gradeItems}
        onApply={(updates) => {
          const byId = new Map(updates.map((u) => [u.id, u]));
          persistLocalGrades(
            gradeItems.map((item) => {
              const u = byId.get(item.id);
              return u ? { ...item, score: u.score, max_score: u.max_score } : item;
            }),
            gradeSettings,
          );
        }}
      />

      {courses.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-line bg-card p-10 text-center">
          <GraduationCap className="mx-auto size-10 text-ink-soft/60" />
          <p className="mt-3 font-display text-lg text-ink">No courses yet</p>
          <p className="mt-1 text-sm text-ink-soft">Add a course before setting up its grades.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {courseCards.map(
            ({
              course,
              color,
              items,
              markedWeight,
              earned,
              average,
              remaining,
              finalWeight,
              courseworkWeight,
              courseworkEarned,
              courseworkMarked,
              courseworkAverage,
              settings,
              bands,
              letter,
              points,
              final,
            }) => {
              const plannerOpen = openDetails.has(course.id);
              return (
                <article
                  key={course.id}
                  id={`grades-${course.id}`}
                  className="scroll-mt-24 overflow-hidden rounded-[2rem] border border-line bg-card shadow-lg"
                >
                  {/* Dark glossy stage */}
                  <div
                    className="relative px-4 pb-5 pt-4 text-white sm:px-5"
                    style={{
                      background: `radial-gradient(55% 45% at 8% 0%, color-mix(in oklab, ${color} 55%, transparent), transparent 65%),
                        radial-gradient(60% 50% at 100% 22%, rgba(200,241,53,.22), transparent 62%),
                        radial-gradient(70% 55% at 50% 110%, rgba(200,241,53,.14), transparent 60%), #0a0c09`,
                    }}
                  >
                    <button
                      type="button"
                      className="block min-w-0 text-left"
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setSchemeOpen(true);
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/80 backdrop-blur">
                        <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
                        {course.code || "Course"} · {settings?.credit_hours ?? 3} CH
                      </span>
                      <h3 className="mt-2 font-display text-xl font-semibold leading-snug">{course.name}</h3>
                    </button>

                    <CourseOrbit
                      items={items}
                      average={average}
                      letter={letter}
                      points={points}
                      onEditItem={(item) => {
                        setSelectedCourseId(course.id);
                        openEditItem(item);
                      }}
                      overview={
                        <div className="space-y-4">
                          <div>
                            <WeightStrip items={items} />
                            <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-white/60">
                              <span>
                                <span className="font-semibold text-white">{percent(markedWeight)}</span> of the grade marked
                              </span>
                              {final && <span>Final {percent(finalWeight)}</span>}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <GlassStat
                              label="Coursework"
                              value={`${percent(courseworkEarned)} / ${percent(courseworkWeight)}`}
                              hint={courseworkMarked > 0 ? `${percent(courseworkAverage ?? 0)} average` : "Nothing marked"}
                              small
                            />
                            <GlassStat
                              label="Average so far"
                              value={average === null ? "—" : percent(average)}
                              valueColor={average === null ? undefined : glow(average)}
                              hint={average === null ? "No grades yet" : `on ${percent(markedWeight)} marked`}
                              small
                            />
                          </div>
                          {final && remaining > 0 && (
                            <div>
                              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
                                <Target className="size-3.5" />
                                To reach · avg in the {percent(remaining)} left
                              </p>
                              <div className="mt-2 grid grid-cols-3 gap-2">
                                {bands.slice(0, 3).map(({ label, minimum }) => {
                                  const needed = neededOnRemaining(minimum, earned, remaining);
                                  const reached = needed !== null && needed <= 0;
                                  const impossible = needed !== null && needed > 100;
                                  const value =
                                    needed === null
                                      ? "—"
                                      : reached
                                        ? "Already there"
                                        : impossible
                                          ? "Over 100%"
                                          : percent(needed);
                                  return (
                                    <div
                                      key={label}
                                      className="rounded-2xl border px-2 py-2 text-center"
                                      style={{
                                        borderColor: reached ? LIME : "rgba(255,255,255,.14)",
                                        backgroundColor: reached ? "rgba(200,241,53,.14)" : "rgba(255,255,255,.06)",
                                        opacity: impossible ? 0.5 : 1,
                                      }}
                                    >
                                      <p className="text-sm font-bold" style={{ color: reached ? LIME : "white" }}>
                                        {label}
                                      </p>
                                      <p className="mt-0.5 text-[11px] font-semibold leading-tight text-white/75">
                                        {reached && <Check className="mr-0.5 inline size-3" />}
                                        {value}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      }
                    />
                  </div>

                  {/* Light tray: sorting, actions, planner */}
                  <div className="p-4 sm:p-5">
                    <div className="-mx-5 -mt-4 sm:-mx-6">
                      <UnsortedGrades
                        rows={(unsortedRows as UnsortedRow[]).filter((row) => row.course_id === course.id)}
                        categories={items.map((item) => ({ id: item.id, title: item.title }))}
                        onAssign={async (row, categoryId) => {
                          const category = gradeItems.find((item) => item.id === categoryId);
                          if (!category) return;
                          const markId = `feed-${row.title.toLowerCase().replace(/\s+/g, " ").trim()}`;
                          const marks = category.marks ?? [];
                          const mark = { id: markId, name: row.title, score: row.score, max_score: row.max_score, counts_for: "here" };
                          const nextMarks = marks.some((m) => m.id === markId)
                            ? marks.map((m) => (m.id === markId ? { ...m, ...mark } : m))
                            : [...marks, mark];
                          persistLocalGrades(
                            gradeItems.map((item) => (item.id === categoryId ? { ...item, marks: nextMarks } : item)),
                            gradeSettings,
                          );
                          await removeUnsortedFn({ data: { id: row.id } });
                          await refetchUnsorted();
                          toast.success(`Added to ${category.title}`);
                        }}
                        onDismiss={async (row) => {
                          await removeUnsortedFn({ data: { id: row.id } });
                          await refetchUnsorted();
                        }}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 rounded-full font-semibold text-black shadow-sm hover:opacity-90"
                        style={{ backgroundColor: LIME }}
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          openNewItem();
                        }}
                      >
                        <Plus className="size-4" />
                        Add assessment
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full border-line bg-card"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setSchemeOpen(true);
                        }}
                      >
                        <SlidersHorizontal className="size-4" />
                        Scheme
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full border-line bg-card"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setImportCourseId(course.id);
                        }}
                      >
                        <ScanText className="size-4" />
                        Import weights
                      </Button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleDetails(course.id)}
                      aria-expanded={plannerOpen}
                      className="mt-3 flex w-full items-center justify-between rounded-2xl bg-cream px-3 py-2.5 text-left text-sm font-semibold text-ink transition hover:bg-accent"
                    >
                      <span className="flex items-center gap-2">
                        <Target className="size-4 text-ink-soft" />
                        Target planner
                      </span>
                      <ChevronDown
                        className={`size-4 text-ink-soft transition-transform ${plannerOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {plannerOpen && (
                      <TargetSimulator
                        items={items.map((item) => ({
                          title: item.title,
                          weight: item.weight,
                          is_final: item.is_final,
                          marks: (item.marks ?? []).map((m) => ({ score: m.score, max_score: m.max_score })),
                          best_count: item.best_count ?? null,
                          expected_count: item.expected_count ?? null,
                        }))}
                        bands={bands.map((b) => ({ label: b.label, minimum: b.minimum }))}
                        currentAverage={average}
                      />
                    )}
                  </div>
                </article>
              );
            },
          )}
        </div>
      )}

      <Dialog open={schemeOpen} onOpenChange={setSchemeOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-2xl border-line bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-ink">Grading scheme</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-ink-soft">
            Enter the assessment components and weights from this course’s official scheme. Weights
            must total no more than 100%, with one final exam component. Percentage and GPA ranges
            match your example; edit them to match the course’s official scheme.
          </p>
          <div className="divide-y divide-line">
            {orderedItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-ink-soft">
                    {percent(item.weight)} ·{" "}
                    {item.best_count
                      ? `best ${item.best_count}${item.expected_count ? ` of ${item.expected_count}` : ""}`
                      : item.score === null
                        ? "Not marked"
                        : `${item.score}/${item.max_score}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${item.title}`}
                    onClick={() => openEditItem(item)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => void handleDeleteItem(item)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
            <span className="font-medium text-ink">Total weight</span>
            <span
              className={
                totalWeight > 100 ? "font-semibold text-destructive" : "font-semibold text-ink"
              }
            >
              {percent(totalWeight)}
            </span>
          </div>

          <Button type="button" className="w-full rounded-full" onClick={openNewItem}>
            + Add assessment component
          </Button>
          {selectedCourse?.code?.toLowerCase().replace(/[\s-]/g, "") === "ciw501" &&
            courseGradeItems.length === 0 && (
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-full"
                onClick={() => {
                  const template = [
                    ["Final Exam", 40, true],
                    ["Mid-Term Exam", 20, false],
                    ["Assignments", 15, false],
                    ["Quiz and in-class assessment", 15, false],
                    ["Poster & Report", 10, false],
                  ] as const;
                  const items = template.map(([title, weight, isFinal]) => ({
                    id: crypto.randomUUID(),
                    course_id: selectedCourseId,
                    title,
                    score: null,
                    max_score: 100,
                    weight,
                    is_final: isFinal,
                  }));
                  try {
                    const existingSettings = gradeSettings.find(
                      (setting) => setting.course_id === selectedCourseId,
                    );
                    const settings: CourseGradeSettings = {
                      course_id: selectedCourseId,
                      credit_hours: 4,
                      grade_cutoffs:
                        existingSettings?.grade_cutoffs ??
                        Object.fromEntries(
                          defaultCutoffs.map((cutoff) => [
                            cutoff.label,
                            {
                              minimum: Number(cutoff.minimum),
                              gpaStart: Number(cutoff.gpaStart),
                              gpaEnd: Number(cutoff.gpaEnd),
                            },
                          ]),
                        ),
                    };
                    persistLocalGrades(
                      [...gradeItems, ...items],
                      [
                        ...gradeSettings.filter(
                          (setting) => setting.course_id !== selectedCourseId,
                        ),
                        settings,
                      ],
                    );
                    setSchemeOpen(false);
                    toast.success("CIW-501 grading scheme added");
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Could not save the grading scheme",
                    );
                  }
                }}
              >
                Use CIW-501 sample scheme (4 credit hours)
              </Button>
            )}
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-2xl border-line bg-card">
          <ScrollPad />
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-ink">
              {editingItem ? "Edit component" : "Add assessment component"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-4">
            <label className="block text-sm text-ink">
              Assessment name
              <Input
                required
                maxLength={200}
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Final exam, assignments…"
                className="mt-1 rounded-xl border-line bg-background"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-ink">
                Weight (%)
                <Input
                  required
                  type="number"
                  min={0.1}
                  max={100}
                  step="0.1"
                  value={form.weight}
                  onChange={(event) => setForm({ ...form, weight: event.target.value })}
                  className="mt-1 rounded-xl border-line bg-background"
                />
              </label>
              <label className="block text-sm text-ink">
                Out of
                <Input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={form.maxScore}
                  onChange={(event) => setForm({ ...form, maxScore: event.target.value })}
                  className="mt-1 rounded-xl border-line bg-background"
                />
              </label>
            </div>
            <p className="-mt-2 text-xs text-ink-soft">
              One total is optional. Leave it empty to calculate this item from the marks below.
            </p>
            <label className="block text-sm text-ink">
              One total (optional)
              <Input
                type="number"
                min={0}
                max={Number(form.maxScore) || undefined}
                step="0.01"
                value={form.score}
                onChange={(event) => setForm({ ...form, score: event.target.value })}
                placeholder="Leave empty to add individual marks"
                className="mt-1 rounded-xl border-line bg-background"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-ink">
                Counts the best
                <Input
                  type="number"
                  min={1}
                  step={1}
                  value={form.bestCount}
                  onChange={(event) => setForm({ ...form, bestCount: event.target.value })}
                  placeholder="e.g. 2"
                  className="mt-1 rounded-xl border-line bg-background"
                />
              </label>
              <label className="block text-sm text-ink">
                Out of how many
                <Input
                  type="number"
                  min={1}
                  step={1}
                  value={form.expectedCount}
                  onChange={(event) => setForm({ ...form, expectedCount: event.target.value })}
                  placeholder="e.g. 3"
                  className="mt-1 rounded-xl border-line bg-background"
                />
              </label>
            </div>
            <p className="-mt-2 text-xs text-ink-soft">
              For “best 2 out of 3”, enter 2 and 3. The course only counts the top two marks.
            </p>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-ink">Marks</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({
                      ...form,
                      marks: [
                        ...form.marks,
                        {
                          id: crypto.randomUUID(),
                          name: "",
                          score: "",
                          maxScore: "10",
                          countsFor: "here",
                        },
                      ],
                    })
                  }
                >
                  Add a mark
                </Button>
              </div>
              {form.marks.map((mark, index) => (
                <div key={mark.id} className="space-y-2 rounded-xl border border-line p-3">
                  <Input
                    aria-label="Mark name"
                    value={mark.name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        marks: form.marks.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, name: event.target.value } : item,
                        ),
                      })
                    }
                    placeholder={`Mark ${index + 1}`}
                    className="rounded-lg border-line bg-background"
                  />
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <Input
                      aria-label="Mark score"
                      type="number"
                      min={0}
                      max={Number(mark.maxScore) || undefined}
                      step="0.01"
                      value={mark.score}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          marks: form.marks.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, score: event.target.value } : item,
                          ),
                        })
                      }
                      placeholder="Score"
                      className="rounded-lg border-line bg-background"
                    />
                    <span className="text-sm text-ink-soft">/</span>
                    <Input
                      aria-label="Mark out of"
                      type="number"
                      min={0.01}
                      step="0.01"
                      value={mark.maxScore}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          marks: form.marks.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, maxScore: event.target.value } : item,
                          ),
                        })
                      }
                      placeholder="Out of"
                      className="rounded-lg border-line bg-background"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label="Counts for"
                      value={mark.countsFor}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          marks: form.marks.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, countsFor: event.target.value } : item,
                          ),
                        })
                      }
                      className="rounded-lg border border-line bg-background px-2 py-1.5 text-xs text-ink"
                    >
                      <option value="here">Counts here</option>
                      {gradeItems
                        .filter(
                          (item) =>
                            item.course_id === selectedCourseId && item.id !== editingItem?.id,
                        )
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            Move to {item.title}
                          </option>
                        ))}
                      <option value="exclude">Don’t count it</option>
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          marks: form.marks.filter((_, itemIndex) => itemIndex !== index),
                        })
                      }
                    >
                      Remove mark
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isFinal}
                onChange={(event) => setForm({ ...form, isFinal: event.target.checked })}
              />
              This is the final exam
            </label>
            <Button type="submit" className="w-full rounded-full">
              {editingItem ? "Save component" : "Add component"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {importCourseId && (
        <WeightsImport
          open
          onOpenChange={(open) => !open && setImportCourseId(null)}
          courseName={courses.find((c) => c.id === importCourseId)?.name ?? "Course"}
          existing={gradeItems.filter((item) => item.course_id === importCourseId)}
          onImport={(rows, creditHours) => {
            const error = importWeights(importCourseId, rows, creditHours);
            if (!error) setImportCourseId(null);
            return error;
          }}
        />
      )}
    </section>
  );
}


// ── Visual helpers for the grades page (display only; no grade maths here) ──────────

const LIME = "#C8F135";

/** Bright version of the red→yellow→green score scale, readable on the dark cards. */
function glow(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return "rgba(255,255,255,.55)";
  const p = Math.max(0, Math.min(100, value));
  const hue = p <= 60 ? (p / 60) * 60 : 60 + ((p - 60) / 40) * 60;
  return `hsl(${hue.toFixed(0)} 90% 62%)`;
}

/** Picks an icon from the assessment's name. */
function iconFor(item: GradeItem): LucideIcon {
  const title = item.title.toLowerCase();
  if (item.is_final || /final/.test(title)) return Trophy;
  if (/quiz/.test(title)) return ListChecks;
  if (/mid/.test(title)) return Timer;
  if (/project/.test(title)) return Boxes;
  if (/lab|practical/.test(title)) return FlaskConical;
  if (/assign|homework|sheet|task/.test(title)) return FilePen;
  if (/attend|participation/.test(title)) return CalendarCheck;
  if (/present|report/.test(title)) return Presentation;
  return Sparkles;
}

const glass: React.CSSProperties = {
  background:
    "radial-gradient(120% 90% at 28% 18%, rgba(255,255,255,.34), rgba(255,255,255,.08) 46%, rgba(255,255,255,.03))",
  border: "1px solid rgba(255,255,255,.16)",
  boxShadow: "inset 0 1px 1px rgba(255,255,255,.35), 0 12px 30px rgba(0,0,0,.45)",
  backdropFilter: "blur(10px)",
  WebkitBackdropFilter: "blur(10px)",
};

/** Circular gauge; value is 0–1 (null shows an empty track). */
function ScoreRing({
  value,
  color,
  size,
  stroke,
  children,
}: {
  value: number | null;
  color: string;
  size: number;
  stroke: number;
  children: React.ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = value === null ? 0 : Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - filled)}
          style={{ transition: "stroke-dashoffset 800ms ease", filter: `drop-shadow(0 0 8px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        {children}
      </div>
    </div>
  );
}

/** The whole course grade as one bar: each assessment is a segment as wide as its weight, filled by its score. */
function WeightStrip({ items }: { items: GradeItem[] }) {
  if (items.length === 0) return <div className="h-2.5 rounded-full border border-dashed border-white/20" />;
  return (
    <div className="flex h-2.5 w-full gap-[3px]" role="img" aria-label="Grade weights and scores">
      {items.map((item) => {
        const progress = itemProgress(item);
        const coverage = item.weight > 0 ? progress.markedWeight / item.weight : 0;
        return (
          <div
            key={item.id}
            title={`${item.title}: ${percent(item.weight)}`}
            className="relative h-full overflow-hidden rounded-full bg-white/10"
            style={{ flexGrow: item.weight, flexBasis: 0 }}
          >
            {progress.ratio !== null && (
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, coverage * 100)}%`,
                  backgroundColor: glow(progress.ratio * 100),
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function GlassStat({
  label,
  value,
  hint,
  valueColor,
  className = "",
  small = false,
}: {
  label: string;
  value: string;
  hint: string;
  valueColor?: string | undefined;
  className?: string;
  small?: boolean;
}) {
  return (
    <div className={`rounded-2xl border border-white/12 bg-white/[.07] p-3 backdrop-blur ${className}`}>
      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">{label}</dt>
      <dd
        className={`mt-1 font-semibold tabular-nums text-white ${small ? "text-base" : "font-display text-2xl"}`}
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value}
      </dd>
      <dd className="truncate text-xs text-white/55">{hint}</dd>
    </div>
  );
}

/** Which marks count toward an item (mirrors itemProgress's best-N pick), for greying out the rest. */
function countedMarkIds(item: GradeItem): Set<string> {
  const marks = (item.marks ?? []).filter(
    (mark) => mark.score !== null && mark.counts_for !== "exclude" && mark.max_score > 0,
  );
  const bestCount = Math.max(1, item.best_count ?? item.expected_count ?? marks.length);
  return new Set(
    marks
      .slice()
      .sort((a, b) => (b.score ?? 0) / b.max_score - (a.score ?? 0) / a.max_score)
      .slice(0, bestCount)
      .map((mark) => mark.id),
  );
}

/**
 * The petal hub (score in the centre, one glossy petal per assessment) plus a swipeable row of
 * panels: an overview, then one per assessment. Each assessment panel's headline drops down its
 * individual marks. Tapping a petal swipes to that panel and opens it.
 */
function CourseOrbit({
  items,
  average,
  letter,
  points,
  overview,
  onEditItem,
}: {
  items: GradeItem[];
  average: number | null;
  letter: string | null;
  points: number | null;
  overview: React.ReactNode;
  onEditItem: (item: GradeItem) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<Set<string>>(() => new Set());

  const petals = items.slice(0, 6);
  const hub = 288;
  const orbit = 104;
  const petalSize = 80;

  function goTo(index: number) {
    const container = scroller.current;
    const slide = container?.children[index] as HTMLElement | undefined;
    if (!container || !slide) return;
    container.scrollTo({
      left: slide.offsetLeft - (container.clientWidth - slide.clientWidth) / 2,
      behavior: "smooth",
    });
    setActive(index);
  }

  function onScroll() {
    const container = scroller.current;
    if (!container) return;
    const centre = container.scrollLeft + container.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    Array.from(container.children).forEach((child, index) => {
      const el = child as HTMLElement;
      const distance = Math.abs(el.offsetLeft + el.clientWidth / 2 - centre);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    setActive(best);
  }

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div>
      {/* Petal hub */}
      <div className="relative mx-auto mt-2" style={{ width: hub, height: hub, maxWidth: "100%" }}>
        {petals.map((item, index) => {
          const angle = -90 + (index * 360) / petals.length;
          const rad = (angle * Math.PI) / 180;
          const x = hub / 2 + orbit * Math.cos(rad) - petalSize / 2;
          const y = hub / 2 + orbit * Math.sin(rad) - petalSize / 2;
          const Icon = iconFor(item);
          const ratio = itemProgress(item).ratio;
          const isActive = active === index + 1;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setOpen((current) => new Set(current).add(item.id));
                goTo(index + 1);
              }}
              className="absolute transition-transform duration-300 hover:scale-105 active:scale-95"
              style={{ left: x, top: y, width: petalSize, height: petalSize }}
              aria-label={`${item.title}: ${ratio === null ? "not marked" : percent(ratio * 100)}`}
            >
              <span
                className="absolute inset-0"
                style={{
                  ...glass,
                  borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%",
                  transform: `rotate(${angle + 90}deg)`,
                  borderColor: isActive ? LIME : "rgba(255,255,255,.16)",
                  boxShadow: isActive
                    ? `0 0 0 1px ${LIME}, 0 0 24px rgba(200,241,53,.45), inset 0 1px 1px rgba(255,255,255,.35)`
                    : glass.boxShadow,
                }}
              />
              <span className="relative flex h-full flex-col items-center justify-center gap-0.5 text-white">
                <Icon className="size-5" style={{ color: isActive ? LIME : "white" }} />
                <span className="max-w-[4.5rem] truncate text-[9px] font-bold uppercase tracking-[0.08em]">
                  {item.title}
                </span>
                <span className="text-[11px] font-semibold tabular-nums" style={{ color: glow(ratio === null ? null : ratio * 100) }}>
                  {ratio === null ? "—" : percent(ratio * 100)}
                </span>
              </span>
            </button>
          );
        })}

        {/* Centre: course score */}
        <button
          type="button"
          onClick={() => goTo(0)}
          className="absolute rounded-full"
          style={{ left: hub / 2 - 58, top: hub / 2 - 58 }}
          aria-label="Course overview"
        >
          <span className="absolute inset-1 rounded-full bg-black/60 backdrop-blur" />
          <ScoreRing size={116} stroke={8} value={average === null ? null : average / 100} color={LIME}>
            <span className="text-2xl font-bold tabular-nums text-white">
              {average === null ? "—" : percent(average)}
            </span>
            {letter ? (
              <span className="mt-0.5 text-xs font-bold" style={{ color: LIME }}>
                {letter}
                {points !== null ? ` · ${points.toFixed(2)}` : ""}
              </span>
            ) : (
              <span className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-white/50">
                {items.length === 0 ? "No scheme" : "Not graded"}
              </span>
            )}
          </ScoreRing>
        </button>
      </div>

      {/* Section tabs */}
      <div className="-mx-1 mt-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {["Overview", ...items.map((item) => item.title)].map((label, index) => (
          <button
            key={`${label}-${index}`}
            type="button"
            onClick={() => goTo(index)}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition"
            style={
              active === index
                ? { backgroundColor: LIME, color: "#0a0c09" }
                : { backgroundColor: "rgba(255,255,255,.08)", color: "rgba(255,255,255,.7)" }
            }
          >
            {label}
          </button>
        ))}
      </div>

      {/* Swipeable panels */}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="-mx-4 mt-2 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5"
      >
        <div className="w-[88%] shrink-0 snap-center rounded-3xl border border-white/10 bg-white/[.05] p-4 backdrop-blur">
          {overview}
        </div>

        {items.map((item) => {
          const Icon = iconFor(item);
          const progress = itemProgress(item);
          const ratio = progress.ratio;
          const isOpen = open.has(item.id);
          const marks = item.marks ?? [];
          const counted = countedMarkIds(item);
          const scoredCount = marks.filter((mark) => mark.score !== null && mark.counts_for !== "exclude").length;
          return (
            <div
              key={item.id}
              className="w-[88%] shrink-0 snap-center rounded-3xl border border-white/10 bg-white/[.05] backdrop-blur"
            >
              <button
                type="button"
                onClick={() => toggle(item.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl" style={glass}>
                  <Icon className="size-5" style={{ color: LIME }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-base font-semibold">{item.title}</span>
                    {item.is_final && (
                      <span className="shrink-0 rounded-full px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-black" style={{ backgroundColor: LIME }}>
                        Final
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-white/55">
                    {percent(item.weight)} of the grade
                    {item.best_count ? ` · best ${item.best_count}${item.expected_count ? ` of ${item.expected_count}` : ""}` : ""}
                    {marks.length ? ` · ${scoredCount} mark${scoredCount === 1 ? "" : "s"}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-lg font-bold tabular-nums" style={{ color: glow(ratio === null ? null : ratio * 100) }}>
                    {ratio === null ? "—" : percent(ratio * 100)}
                  </span>
                  <ChevronDown className={`size-4 text-white/60 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </span>
              </button>

              <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${ratio === null ? 0 : Math.min(100, ratio * 100)}%`,
                    backgroundColor: glow(ratio === null ? null : ratio * 100),
                  }}
                />
              </div>

              {isOpen ? (
                <div className="p-4 pt-3">
                  <ul className="divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/10 bg-black/25">
                    {marks.length > 0 ? (
                      marks.map((mark) => {
                        const pct = mark.score === null || mark.max_score <= 0 ? null : (mark.score / mark.max_score) * 100;
                        const excluded = mark.counts_for === "exclude";
                        const dropped = !excluded && mark.score !== null && !counted.has(mark.id);
                        return (
                          <li key={mark.id} className={`px-3 py-2.5 ${excluded || dropped ? "opacity-45" : ""}`}>
                            <div className="flex items-center justify-between gap-3 text-sm">
                              <span className="min-w-0 truncate font-medium">
                                {mark.name}
                                {(excluded || dropped) && (
                                  <span className="ml-1.5 text-[10px] uppercase tracking-wide text-white/60">
                                    {excluded ? "excluded" : "not counted"}
                                  </span>
                                )}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                <span className="text-white/60">
                                  {mark.score === null ? "—" : `${mark.score}/${mark.max_score}`}
                                </span>
                                <span className="ml-2 font-semibold" style={{ color: glow(pct) }}>
                                  {pct === null ? "" : percent(pct)}
                                </span>
                              </span>
                            </div>
                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${pct === null ? 0 : Math.min(100, pct)}%`, backgroundColor: glow(pct) }}
                              />
                            </div>
                          </li>
                        );
                      })
                    ) : item.score !== null ? (
                      <li className="flex items-center justify-between px-3 py-2.5 text-sm">
                        <span className="font-medium">{item.title}</span>
                        <span className="tabular-nums text-white/70">
                          {item.score}/{item.max_score}
                        </span>
                      </li>
                    ) : (
                      <li className="px-3 py-3 text-sm text-white/55">Not marked yet.</li>
                    )}
                  </ul>
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/20"
                  >
                    <Pencil className="size-3.5" />
                    Edit {item.title}
                  </button>
                </div>
              ) : (
                <p className="px-4 pb-4 pt-2 text-xs text-white/45">Tap to see each mark</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Dots */}
      <div className="mt-3 flex justify-center gap-1.5">
        {[0, ...items.map((_, index) => index + 1)].map((index) => (
          <button
            key={index}
            type="button"
            onClick={() => goTo(index)}
            aria-label={`Go to panel ${index + 1}`}
            className="h-1.5 rounded-full transition-all"
            style={{
              width: active === index ? 18 : 6,
              backgroundColor: active === index ? LIME : "rgba(255,255,255,.3)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
