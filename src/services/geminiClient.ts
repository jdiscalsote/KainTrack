import type {
  CompareGoal,
  CompareResult,
  MealAnalysisResponse,
} from "../types/nutrition";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}

export function analyzeFoodImage(params: {
  imageBase64: string;
  mimeType: string;
  hint?: string;
}): Promise<MealAnalysisResponse> {
  return postJson<MealAnalysisResponse>("/api/analyze-image", params);
}

export function parseNaturalMealText(
  text: string
): Promise<MealAnalysisResponse> {
  return postJson<MealAnalysisResponse>("/api/parse-text", { text });
}

export function compareNutritionItems(params: {
  goal: CompareGoal;
  itemA: { text?: string; imageBase64?: string; mimeType?: string };
  itemB: { text?: string; imageBase64?: string; mimeType?: string };
}): Promise<CompareResult> {
  return postJson<CompareResult>("/api/compare-items", params);
}
