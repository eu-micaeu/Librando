package main

import (
	"context"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type catalogLessonMeta struct {
	LessonID string
	ModuleID string
	Active   bool
}

var lessonCatalog = map[string]catalogLessonMeta{
	"m1-vogais":              {LessonID: "m1-vogais", ModuleID: "m1-alfabeto", Active: true},
	"m1-consoantes-base":     {LessonID: "m1-consoantes-base", ModuleID: "m1-alfabeto", Active: true},
	"m1-consoantes-proximas": {LessonID: "m1-consoantes-proximas", ModuleID: "m1-alfabeto", Active: true},
	"m1-soletracao":          {LessonID: "m1-soletracao", ModuleID: "m1-alfabeto", Active: true},
	"m2-numeros-0-5":         {LessonID: "m2-numeros-0-5", ModuleID: "m2-numeros", Active: true},
	"m2-numeros-6-9":         {LessonID: "m2-numeros-6-9", ModuleID: "m2-numeros", Active: true},
	"m2-desafio-numeros":     {LessonID: "m2-desafio-numeros", ModuleID: "m2-numeros", Active: true},
	"m3-letras-dinamicas":    {LessonID: "m3-letras-dinamicas", ModuleID: "m3-movimento", Active: false},
	"m3-cumprimentos":        {LessonID: "m3-cumprimentos", ModuleID: "m3-movimento", Active: false},
	"m4-familia":             {LessonID: "m4-familia", ModuleID: "m4-cotidiano", Active: false},
	"m4-rotina":              {LessonID: "m4-rotina", ModuleID: "m4-cotidiano", Active: false},
}

type lessonProgress struct {
	LessonID        string    `bson:"lesson_id" json:"lessonId"`
	ModuleID        string    `bson:"module_id" json:"moduleId"`
	Completed       bool      `bson:"completed" json:"completed"`
	BestAccuracy    int       `bson:"best_accuracy" json:"bestAccuracy"`
	Attempts        int       `bson:"attempts" json:"attempts"`
	LastPracticedAt time.Time `bson:"last_practiced_at" json:"lastPracticedAt"`
}

const minCompletionAccuracy = 60

type practiceAttempt struct {
	LessonID    string    `bson:"lesson_id" json:"lessonId"`
	ModuleID    string    `bson:"module_id" json:"moduleId"`
	Completed   bool      `bson:"completed" json:"completed"`
	Accuracy    int       `bson:"accuracy" json:"accuracy"`
	DurationSec int       `bson:"duration_sec" json:"durationSec"`
	SignsPassed []string  `bson:"signs_passed" json:"signsPassed"`
	CompletedAt time.Time `bson:"completed_at" json:"completedAt"`
}

type userProgressDoc struct {
	ID             primitive.ObjectID        `bson:"_id,omitempty" json:"-"`
	UserID         string                    `bson:"user_id" json:"userId"`
	StreakDays     int                       `bson:"streak_days" json:"streakDays"`
	LastActiveDate string                    `bson:"last_active_date" json:"lastActiveDate"`
	Lessons        map[string]lessonProgress `bson:"lessons" json:"lessons"`
	RecentAttempts []practiceAttempt         `bson:"recent_attempts" json:"recentAttempts"`
	UpdatedAt      time.Time                 `bson:"updated_at" json:"updatedAt"`
}

type completeLessonRequest struct {
	Accuracy    int      `json:"accuracy"`
	DurationSec int      `json:"durationSec"`
	SignsPassed []string `json:"signsPassed"`
}

type progressSummaryResponse struct {
	StreakDays         int                       `json:"streakDays"`
	CompletedCount     int                       `json:"completedCount"`
	ActiveLessonsTotal int                       `json:"activeLessonsTotal"`
	Lessons            map[string]lessonProgress `json:"lessons"`
	RecentAttempts     []practiceAttempt         `json:"recentAttempts"`
}

func activeLessonsCount() int {
	total := 0
	for _, item := range lessonCatalog {
		if item.Active {
			total++
		}
	}
	return total
}

func computeNextStreak(lastActiveDate string, currentStreak int, now time.Time) (int, string) {
	today := now.UTC().Format("2006-01-02")
	if lastActiveDate == today {
		if currentStreak < 1 {
			return 1, today
		}
		return currentStreak, today
	}
	yesterday := now.UTC().AddDate(0, 0, -1).Format("2006-01-02")
	if lastActiveDate == yesterday {
		return currentStreak + 1, today
	}
	return 1, today
}

func mergeUniqueStrings(existing, incoming []string) []string {
	seen := make(map[string]struct{}, len(existing)+len(incoming))
	for _, s := range existing {
		clean := strings.TrimSpace(strings.ToUpper(s))
		if clean != "" {
			seen[clean] = struct{}{}
		}
	}
	for _, s := range incoming {
		clean := strings.TrimSpace(strings.ToUpper(s))
		if clean != "" {
			seen[clean] = struct{}{}
		}
	}
	merged := make([]string, 0, len(seen))
	for s := range seen {
		merged = append(merged, s)
	}
	sort.Strings(merged)
	return merged
}

func buildProgressSummary(doc userProgressDoc) progressSummaryResponse {
	if doc.Lessons == nil {
		doc.Lessons = map[string]lessonProgress{}
	}
	if doc.RecentAttempts == nil {
		doc.RecentAttempts = []practiceAttempt{}
	}

	completedCount := 0
	for _, lp := range doc.Lessons {
		if meta, ok := lessonCatalog[lp.LessonID]; ok && meta.Active && lp.Completed {
			completedCount++
		}
	}

	return progressSummaryResponse{
		StreakDays:         doc.StreakDays,
		CompletedCount:     completedCount,
		ActiveLessonsTotal: activeLessonsCount(),
		Lessons:            doc.Lessons,
		RecentAttempts:     doc.RecentAttempts,
	}
}

func applyLessonCompletion(doc *userProgressDoc, meta catalogLessonMeta, req completeLessonRequest, now time.Time) bool {
	if doc.Lessons == nil {
		doc.Lessons = map[string]lessonProgress{}
	}

	accuracy := req.Accuracy
	if accuracy < 0 {
		accuracy = 0
	}
	if accuracy > 100 {
		accuracy = 100
	}
	durationSec := req.DurationSec
	if durationSec < 0 {
		durationSec = 0
	}

	cleanedSigns := mergeUniqueStrings(nil, req.SignsPassed)
	passed := accuracy >= minCompletionAccuracy && len(cleanedSigns) > 0

	prev := doc.Lessons[meta.LessonID]
	bestAccuracy := prev.BestAccuracy
	if accuracy > bestAccuracy {
		bestAccuracy = accuracy
	}

	doc.Lessons[meta.LessonID] = lessonProgress{
		LessonID:        meta.LessonID,
		ModuleID:        meta.ModuleID,
		Completed:       prev.Completed || passed,
		BestAccuracy:    bestAccuracy,
		Attempts:        prev.Attempts + 1,
		LastPracticedAt: now.UTC(),
	}

	if passed {
		doc.StreakDays, doc.LastActiveDate = computeNextStreak(doc.LastActiveDate, doc.StreakDays, now)
	}
	doc.UpdatedAt = now.UTC()

	attempt := practiceAttempt{
		LessonID:    meta.LessonID,
		ModuleID:    meta.ModuleID,
		Completed:   passed,
		Accuracy:    accuracy,
		DurationSec: durationSec,
		SignsPassed: cleanedSigns,
		CompletedAt: now.UTC(),
	}
	doc.RecentAttempts = append([]practiceAttempt{attempt}, doc.RecentAttempts...)
	if len(doc.RecentAttempts) > 15 {
		doc.RecentAttempts = doc.RecentAttempts[:15]
	}

	return passed
}

func (app *application) loadUserProgress(ctx context.Context, userID string) (userProgressDoc, error) {
	collection := app.database.Collection("user_progress")
	var doc userProgressDoc
	err := collection.FindOne(ctx, bson.M{"user_id": userID}).Decode(&doc)
	if err == mongo.ErrNoDocuments {
		return userProgressDoc{
			UserID:         userID,
			Lessons:        map[string]lessonProgress{},
			RecentAttempts: []practiceAttempt{},
		}, nil
	}
	if err != nil {
		return userProgressDoc{}, err
	}
	if doc.Lessons == nil {
		doc.Lessons = map[string]lessonProgress{}
	}
	if doc.RecentAttempts == nil {
		doc.RecentAttempts = []practiceAttempt{}
	}
	return doc, nil
}

func (app *application) getProgress(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	doc, err := app.loadUserProgress(ctx, claims.Subject)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível carregar seu progresso"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"progress": buildProgressSummary(doc)})
}

func (app *application) completeLesson(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	lessonID := strings.TrimSpace(c.Param("lessonId"))
	meta, valid := lessonCatalog[lessonID]
	if !valid || !meta.Active {
		c.JSON(http.StatusBadRequest, gin.H{"error": "lição inválida ou ainda indisponível"})
		return
	}

	var req completeLessonRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "dados da prática inválidos"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	doc, err := app.loadUserProgress(ctx, claims.Subject)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível carregar seu progresso"})
		return
	}

	now := time.Now().UTC()
	completed := applyLessonCompletion(&doc, meta, req, now)

	collection := app.database.Collection("user_progress")
	opts := options.Update().SetUpsert(true)
	update := bson.M{
		"$set": bson.M{
			"user_id":          claims.Subject,
			"streak_days":      doc.StreakDays,
			"last_active_date": doc.LastActiveDate,
			"lessons":          doc.Lessons,
			"recent_attempts":  doc.RecentAttempts,
			"updated_at":       doc.UpdatedAt,
		},
	}
	if _, err := collection.UpdateOne(ctx, bson.M{"user_id": claims.Subject}, update, opts); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível salvar seu progresso"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"completed": completed,
		"progress":  buildProgressSummary(doc),
	})
}
