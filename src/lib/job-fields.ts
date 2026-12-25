import { db } from "@/db";
import { jobCategories } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { ApiError } from "./auth";
import { s, optS, oneOf, optInt, dateV, need } from "./validate";

export async function parseJobInput(b: Record<string, unknown>) {
  const title = s(b.title, "Job title", 4, 160);
  need(typeof b.categoryId === "number" && Number.isInteger(b.categoryId), "Choose a job category.");
  const cat = await db
    .select({ id: jobCategories.id })
    .from(jobCategories)
    .where(and(eq(jobCategories.id, b.categoryId as number), eq(jobCategories.isActive, true)))
    .limit(1);
  if (!cat[0]) throw new ApiError(400, "Selected category does not exist.");
  const location = s(b.location, "Job location", 2, 120);
  const employmentType = oneOf(
    b.employmentType,
    ["full_time", "part_time", "contract", "internship", "temporary", "remote"] as const,
    "Employment type"
  );
  const experienceLevel = oneOf(
    b.experienceLevel,
    ["entry", "mid", "senior", "executive"] as const,
    "Experience level"
  );
  const educationLevel = oneOf(
    b.educationLevel,
    ["any", "certificate", "diploma", "degree", "masters", "phd"] as const,
    "Education requirement"
  );
  const salaryMin = optInt(b.salaryMin, "Minimum salary", 0, 1_000_000_000);
  const salaryMax = optInt(b.salaryMax, "Maximum salary", 0, 1_000_000_000);
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
    throw new ApiError(400, "Minimum salary cannot exceed maximum salary.");
  }
  const skills = optS(b.skills, "Skills", 1000);
  const description = s(b.description, "Job description", 30, 20000);
  const responsibilities = optS(b.responsibilities, "Responsibilities", 10000);
  const applicationInstructions = optS(b.applicationInstructions, "Application instructions", 4000);
  const deadline = dateV(b.deadline, "Application deadline");
  if (deadline && deadline.getTime() < Date.now()) {
    throw new ApiError(400, "Application deadline must be in the future.");
  }
  return {
    title,
    categoryId: cat[0].id,
    location,
    employmentType,
    experienceLevel,
    educationLevel,
    salaryMin,
    salaryMax,
    skills,
    description,
    responsibilities,
    applicationInstructions,
    deadline,
  };
}