package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
	"golang.org/x/crypto/bcrypt"
)

type application struct {
	mongoClient   *mongo.Client
	database      *mongo.Database
	jwtSecret     []byte
	jwtExpiration time.Duration
	cookieSecure  bool
}

type user struct {
	ID           primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Name         string             `bson:"name" json:"name"`
	Email        string             `bson:"email" json:"email"`
	AvatarURL    string             `bson:"avatar_url,omitempty" json:"avatarUrl"`
	PasswordHash string             `bson:"password_hash" json:"-"`
	CreatedAt    time.Time          `bson:"created_at" json:"createdAt"`
}

type authRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type updateProfileRequest struct {
	AvatarURL string `json:"avatarUrl"`
}

type deleteAccountRequest struct {
	Password string `json:"password"`
}

const maxAvatarDataURLLength = 512 * 1024

func isValidAvatarURL(value string) bool {
	if value == "" {
		return true
	}
	if len(value) > maxAvatarDataURLLength {
		return false
	}
	return strings.HasPrefix(value, "data:image/jpeg;base64,") ||
		strings.HasPrefix(value, "data:image/png;base64,") ||
		strings.HasPrefix(value, "data:image/webp;base64,")
}

func serializeUser(account user) gin.H {
	return gin.H{
		"id":        account.ID.Hex(),
		"name":      account.Name,
		"email":     account.Email,
		"avatarUrl": account.AvatarURL,
		"createdAt": account.CreatedAt,
	}
}

func main() {
	port := os.Getenv("PORT")
	mongoURI := os.Getenv("MONGO_URI")
	databaseName := os.Getenv("MONGO_DATABASE")
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET is required")
	}

	expirationHours, err := strconv.Atoi(os.Getenv("JWT_EXPIRATION_HOURS"))
	if err != nil || expirationHours <= 0 {
		log.Fatal("JWT_EXPIRATION_HOURS must be a positive integer")
	}
	cookieSecure, err := strconv.ParseBool(os.Getenv("COOKIE_SECURE"))
	if err != nil {
		log.Fatal("COOKIE_SECURE must be true or false")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	client, err := mongo.Connect(ctx, options.Client().ApplyURI(mongoURI))
	if err != nil {
		log.Fatalf("connect to MongoDB: %v", err)
	}
	defer func() {
		if err := client.Disconnect(context.Background()); err != nil {
			log.Printf("disconnect MongoDB: %v", err)
		}
	}()

	if err := client.Ping(ctx, nil); err != nil {
		log.Fatalf("ping MongoDB: %v", err)
	}

	app := &application{
		mongoClient:   client,
		database:      client.Database(databaseName),
		jwtSecret:     []byte(jwtSecret),
		jwtExpiration: time.Duration(expirationHours) * time.Hour,
		cookieSecure:  cookieSecure,
	}
	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())
	router.Use(cors.New(cors.Config{
		AllowOrigins:     []string{os.Getenv("CORS_ORIGIN")},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	router.GET("/api/health", app.health)
	router.POST("/api/auth/register", app.register)
	router.POST("/api/auth/login", app.login)
	router.GET("/api/auth/me", app.me)
	router.PUT("/api/auth/profile", app.updateProfile)
	router.DELETE("/api/auth/me", app.deleteAccount)
	router.POST("/api/auth/logout", app.logout)
	router.GET("/api/learning/progress", app.getProgress)
	router.POST("/api/learning/lessons/:lessonId/complete", app.completeLesson)

	log.Printf("Librando API listening on :%s", port)
	if err := http.ListenAndServe(":"+port, router); err != nil {
		log.Fatal(err)
	}
}

func (app *application) health(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()

	if err := app.mongoClient.Ping(ctx, nil); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "degraded", "database": "unavailable"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "ok", "database": "connected"})
}

func (app *application) register(c *gin.Context) {
	var request authRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "dados inválidos"})
		return
	}

	request.Name = strings.TrimSpace(request.Name)
	request.Email = strings.ToLower(strings.TrimSpace(request.Email))
	if request.Name == "" || request.Email == "" || len(request.Password) < 6 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "nome, email e senha de pelo menos 6 caracteres são obrigatórios"})
		return
	}

	collection := app.database.Collection("users")
	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	var existing user
	if err := collection.FindOne(ctx, bson.M{"email": request.Email}).Decode(&existing); err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "este email já está cadastrado"})
		return
	} else if err != mongo.ErrNoDocuments {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível verificar o cadastro"})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(request.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível proteger a senha"})
		return
	}

	created := user{
		ID:           primitive.NewObjectID(),
		Name:         request.Name,
		Email:        request.Email,
		PasswordHash: string(hash),
		CreatedAt:    time.Now().UTC(),
	}
	if _, err := collection.InsertOne(ctx, created); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível criar o usuário"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"user": serializeUser(created)})
}

func (app *application) login(c *gin.Context) {
	var request authRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "dados inválidos"})
		return
	}

	request.Email = strings.ToLower(strings.TrimSpace(request.Email))
	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	var stored user
	err := app.database.Collection("users").FindOne(ctx, bson.M{"email": request.Email}).Decode(&stored)
	if err != nil || bcrypt.CompareHashAndPassword([]byte(stored.PasswordHash), []byte(request.Password)) != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "email ou senha incorretos"})
		return
	}

	token, err := app.createToken(stored)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível criar a sessão"})
		return
	}
	app.setAuthCookie(c, token)

	c.JSON(http.StatusOK, gin.H{"user": serializeUser(stored)})
}

func (app *application) me(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	objectID, err := primitive.ObjectIDFromHex(claims.Subject)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão inválida"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	var stored user
	if err := app.database.Collection("users").FindOne(ctx, bson.M{"_id": objectID}).Decode(&stored); err != nil {
		if err == mongo.ErrNoDocuments {
			app.clearAuthCookie(c)
			c.JSON(http.StatusUnauthorized, gin.H{"error": "usuário não encontrado"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível carregar seus dados"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": serializeUser(stored)})
}

func (app *application) updateProfile(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	objectID, err := primitive.ObjectIDFromHex(claims.Subject)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão inválida"})
		return
	}

	var request updateProfileRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "dados inválidos"})
		return
	}

	request.AvatarURL = strings.TrimSpace(request.AvatarURL)
	if !isValidAvatarURL(request.AvatarURL) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "imagem inválida. Use PNG, JPG ou WEBP de até 512 KB"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	collection := app.database.Collection("users")
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var updated user
	err = collection.FindOneAndUpdate(
		ctx,
		bson.M{"_id": objectID},
		bson.M{"$set": bson.M{"avatar_url": request.AvatarURL}},
		opts,
	).Decode(&updated)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			c.JSON(http.StatusNotFound, gin.H{"error": "usuário não encontrado"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível atualizar a foto de perfil"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": serializeUser(updated)})
}

func (app *application) deleteAccount(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	objectID, err := primitive.ObjectIDFromHex(claims.Subject)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão inválida"})
		return
	}

	var request deleteAccountRequest
	if err := c.ShouldBindJSON(&request); err != nil || request.Password == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "informe sua senha para confirmar a exclusão"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	usersCol := app.database.Collection("users")
	var stored user
	if err := usersCol.FindOne(ctx, bson.M{"_id": objectID}).Decode(&stored); err != nil {
		if err == mongo.ErrNoDocuments {
			app.clearAuthCookie(c)
			c.JSON(http.StatusNotFound, gin.H{"error": "usuário não encontrado"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível verificar sua conta"})
		return
	}

	if bcrypt.CompareHashAndPassword([]byte(stored.PasswordHash), []byte(request.Password)) != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "senha incorreta"})
		return
	}

	if _, err := app.database.Collection("user_progress").DeleteMany(ctx, bson.M{"user_id": claims.Subject}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível remover seu progresso"})
		return
	}

	if _, err := usersCol.DeleteOne(ctx, bson.M{"_id": objectID}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível deletar sua conta"})
		return
	}

	app.clearAuthCookie(c)
	c.Status(http.StatusNoContent)
}

func (app *application) logout(c *gin.Context) {
	app.clearAuthCookie(c)
	c.Status(http.StatusNoContent)
}

func (app *application) clearAuthCookie(c *gin.Context) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     "librando_token",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   app.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
}

type tokenClaims struct {
	Name  string `json:"name"`
	Email string `json:"email"`
	jwt.RegisteredClaims
}

func (app *application) createToken(account user) (string, error) {
	now := time.Now()
	claims := tokenClaims{
		Name:  account.Name,
		Email: account.Email,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   account.ID.Hex(),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(app.jwtExpiration)),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(app.jwtSecret)
}

func (app *application) setAuthCookie(c *gin.Context, token string) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     "librando_token",
		Value:    token,
		Path:     "/",
		MaxAge:   int(app.jwtExpiration.Seconds()),
		HttpOnly: true,
		Secure:   app.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
}

func (app *application) tokenClaims(c *gin.Context) (*tokenClaims, bool) {
	cookie, err := c.Request.Cookie("librando_token")
	if err != nil || cookie.Value == "" {
		return nil, false
	}

	claims := &tokenClaims{}
	token, err := jwt.ParseWithClaims(cookie.Value, claims, func(token *jwt.Token) (interface{}, error) {
		if token.Method != jwt.SigningMethodHS256 {
			return nil, jwt.ErrTokenSignatureInvalid
		}
		return app.jwtSecret, nil
	})
	if err != nil || !token.Valid {
		return nil, false
	}

	return claims, true
}
