package main

import (
	"strings"
	"testing"
	"time"
)

func TestIsValidAvatarURL(t *testing.T) {
	if !isValidAvatarURL("") {
		t.Fatal("expected empty avatar URL to be valid (photo removal)")
	}
	if !isValidAvatarURL("data:image/jpeg;base64,/9j/4AAQSkZJRg==") {
		t.Fatal("expected JPEG data URL to be valid")
	}
	if !isValidAvatarURL("data:image/png;base64,iVBORw0KGgo=") {
		t.Fatal("expected PNG data URL to be valid")
	}
	if !isValidAvatarURL("data:image/webp;base64,UklGRg==") {
		t.Fatal("expected WebP data URL to be valid")
	}
	if isValidAvatarURL("data:image/svg+xml;base64,PHN2Zz4=") {
		t.Fatal("expected SVG data URL to be rejected")
	}
	if isValidAvatarURL("https://example.com/avatar.png") {
		t.Fatal("expected external URL to be rejected")
	}
	oversized := "data:image/jpeg;base64," + strings.Repeat("A", maxAvatarDataURLLength)
	if isValidAvatarURL(oversized) {
		t.Fatal("expected oversized avatar data URL to be rejected")
	}
}

func TestComputeNextStreak(t *testing.T) {
	day1 := time.Date(2026, 11, 28, 15, 0, 0, 0, time.UTC)
	day2 := day1.AddDate(0, 0, 1)
	day4 := day1.AddDate(0, 0, 3)

	streak, date := computeNextStreak("", 0, day1)
	if streak != 1 || date != "2026-11-28" {
		t.Fatalf("expected streak 1 on first day, got %d (%s)", streak, date)
	}

	streak, date = computeNextStreak(date, streak, day1.Add(2*time.Hour))
	if streak != 1 || date != "2026-11-28" {
		t.Fatalf("expected same-day practice to preserve streak 1, got %d", streak)
	}

	streak, date = computeNextStreak(date, streak, day2)
	if streak != 2 || date != "2026-11-29" {
		t.Fatalf("expected consecutive day to increment streak to 2, got %d", streak)
	}

	streak, _ = computeNextStreak(date, streak, day4)
	if streak != 1 {
		t.Fatalf("expected gap of >1 day to reset streak to 1, got %d", streak)
	}
}

func TestApplyLessonCompletion(t *testing.T) {
	doc := userProgressDoc{UserID: "user-1"}
	meta := lessonCatalog["m1-vogais"]
	now := time.Date(2026, 11, 28, 18, 0, 0, 0, time.UTC)

	applyLessonCompletion(&doc, meta, completeLessonRequest{
		Accuracy:    88,
		DurationSec: 42,
		SignsPassed: []string{"a", "E", "I", "O", "U"},
	}, now)

	if doc.StreakDays != 1 {
		t.Fatalf("expected streak 1, got %d", doc.StreakDays)
	}

	applyLessonCompletion(&doc, meta, completeLessonRequest{
		Accuracy:    96,
		DurationSec: 30,
		SignsPassed: []string{"A", "E", "I", "O", "U"},
	}, now.Add(time.Hour))

	summary := buildProgressSummary(doc)
	if summary.CompletedCount != 1 {
		t.Fatalf("expected 1 completed lesson, got %d", summary.CompletedCount)
	}
	if summary.MasteredSignsCount != 5 {
		t.Fatalf("expected 5 mastered signs, got %d", summary.MasteredSignsCount)
	}
	if summary.Lessons["m1-vogais"].BestAccuracy != 96 {
		t.Fatalf("expected best accuracy 96, got %d", summary.Lessons["m1-vogais"].BestAccuracy)
	}
	if summary.Lessons["m1-vogais"].Attempts != 2 {
		t.Fatalf("expected 2 attempts, got %d", summary.Lessons["m1-vogais"].Attempts)
	}
}
