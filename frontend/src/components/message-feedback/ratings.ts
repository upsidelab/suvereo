export const RATINGS = { 1: "Poor", 2: "Fair", 3: "Good", 4: "Very good", 5: "Excellent" } as const;

export type Rating = keyof typeof RATINGS;

export const RATING_VALUES: Rating[] = [1, 2, 3, 4, 5];
