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
	XPReward int
	Active   bool
}

var lessonCatalog = map[string]catalogLessonMeta{
	"m1-vogais":              {LessonID: "m1-vogais", ModuleID: "m1-alfabeto", XPReward: 50, Active: true},
	"m1-consoantes-base":     {LessonID: "m1-consoantes-base", ModuleID: "m1-alfabeto", XPReward: 70, Active: true},
	"m1-consoantes-proximas": {LessonID: "m1-consoantes-proximas", ModuleID: "m1-alfabeto", XPReward: 90, Active: true},
	"m1-soletracao":          {LessonID: "m1-soletracao", ModuleID: "m1-alfabeto", XPReward: 100, Active: true},
	"m2-numeros-0-5":         {LessonID: "m2-numeros-0-5", ModuleID: "m2-numeros", XPReward: 60, Active: true},
	"m2-numeros-6-9":         {LessonID: "m2-numeros-6-9", ModuleID: "m2-numeros", XPReward: 75, Active: true},
	"m2-desafio-numeros":     {LessonID: "m2-desafio-numeros", ModuleID: "m2-numeros", XPReward: 85, Active: true},
	"m3-letras-dinamicas":    {LessonID: "m3-letras-dinamicas", ModuleID: "m3-movimento", XPReward: 100, Active: false},
	"m3-cumprimentos":        {LessonID: "m3-cumprimentos", ModuleID: "m3-movimento", XPReward: 100, Active: false},
	"m4-familia":             {LessonID: "m4-familia", ModuleID: "m4-cotidiano", XPReward: 110, Active: false},
	"m4-rotina":              {LessonID: "m4-rotina", ModuleID: "m4-cotidiano", XPReward: 120, Active: false},
}

const replayBonusXP = 15

type lessonProgress struct {
	LessonID        string    `bson:"lesson_id" json:"lessonId"`
	ModuleID        string    `bson:"module_id" json:"moduleId"`
	Completed       bool      `bson:"completed" json:"completed"`
	BestAccuracy    int       `bson:"best_accuracy" json:"bestAccuracy"`
	Attempts        int       `bson:"attempts" json:"attempts"`
	MasteredSigns   []string  `bson:"mastered_signs" json:"masteredSigns"`
	XP              int       `bson:"xp" json:"xp"`
	LastPracticedAt time.Time `bson:"last_practiced_at" json:"lastPracticedAt"`
}

type practiceAttempt struct {
	LessonID    string    `bson:"lesson_id" json:"lessonId"`
	ModuleID    string    `bson:"module_id" json:"moduleId"`
	Accuracy    int       `bson:"accuracy" json:"accuracy"`
	DurationSec int       `bson:"duration_sec" json:"durationSec"`
	SignsPassed []string  `bson:"signs_passed" json:"signsPassed"`
	XPEarned    int       `bson:"xp_earned" json:"xpEarned"`
	CompletedAt time.Time `bson:"completed_at" json:"completedAt"`
}

type userProgressDoc struct {
	ID             primitive.ObjectID        `bson:"_id,omitempty" json:"-"`
	UserID         string                    `bson:"user_id" json:"userId"`
	TotalXP        int                       `bson:"total_xp" json:"totalXp"`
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
	TotalXP            int                       `json:"totalXp"`
	Level              int                       `json:"level"`
	StreakDays         int                       `json:"streakDays"`
	CompletedCount     int                       `json:"completedCount"`
	ActiveLessonsTotal int                       `json:"activeLessonsTotal"`
	MasteredSignsCount int                       `json:"masteredSignsCount"`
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

func calculateLevel(totalXP int) int {
	if totalXP <= 0 {
		return 1
	}
	return (totalXP / 120) + 1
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
	allSigns := map[string]struct{}{}
	for _, lp := range doc.Lessons {
		if lp.Completed {
			completedCount++
		}
		for _, sign := range lp.MasteredSigns {
			allSigns[sign] = struct{}{}
		}
	}

	return progressSummaryResponse{
		TotalXP:            doc.TotalXP,
		Level:              calculateLevel(doc.TotalXP),
		StreakDays:         doc.StreakDays,
		CompletedCount:     completedCount,
		ActiveLessonsTotal: activeLessonsCount(),
		MasteredSignsCount: len(allSigns),
		Lessons:            doc.Lessons,
		RecentAttempts:     doc.RecentAttempts,
	}
}

func applyLessonCompletion(doc *userProgressDoc, meta catalogLessonMeta, req completeLessonRequest, now time.Time) int {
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

	prev, exists := doc.Lessons[meta.LessonID]
	xpEarned := meta.XPReward
	if exists && prev.Completed {
		xpEarned = replayBonusXP
	}

	mergedSigns := mergeUniqueStrings(prev.MasteredSigns, req.SignsPassed)
	bestAccuracy := prev.BestAccuracy
	if accuracy > bestAccuracy {
		bestAccuracy = accuracy
	}

	doc.Lessons[meta.LessonID] = lessonProgress{
		LessonID:        meta.LessonID,
		ModuleID:        meta.ModuleID,
		Completed:       true,
		BestAccuracy:    bestAccuracy,
		Attempts:        prev.Attempts + 1,
		MasteredSigns:   mergedSigns,
		XP:              prev.XP + xpEarned,
		LastPracticedAt: now.UTC(),
	}

	doc.TotalXP += xpEarned
	doc.StreakDays, doc.LastActiveDate = computeNextStreak(doc.LastActiveDate, doc.StreakDays, now)
	doc.UpdatedAt = now.UTC()

	attempt := practiceAttempt{
		LessonID:    meta.LessonID,
		ModuleID:    meta.ModuleID,
		Accuracy:    accuracy,
		DurationSec: durationSec,
		SignsPassed: mergeUniqueStrings(nil, req.SignsPassed),
		XPEarned:    xpEarned,
		CompletedAt: now.UTC(),
	}
	doc.RecentAttempts = append([]practiceAttempt{attempt}, doc.RecentAttempts...)
	if len(doc.RecentAttempts) > 15 {
		doc.RecentAttempts = doc.RecentAttempts[:15]
	}

	return xpEarned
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
	xpEarned := applyLessonCompletion(&doc, meta, req, now)

	collection := app.database.Collection("user_progress")
	opts := options.Update().SetUpsert(true)
	update := bson.M{
		"$set": bson.M{
			"user_id":          claims.Subject,
			"total_xp":         doc.TotalXP,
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
		"xpEarned": xpEarned,
		"progress": buildProgressSummary(doc),
	})
}
