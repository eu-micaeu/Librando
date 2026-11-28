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
	PasswordHash string             `bson:"password_hash" json:"-"`
	CreatedAt    time.Time          `bson:"created_at" json:"created_at"`
}

type authRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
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
	router.POST("/api/auth/logout", app.logout)
	router.GET("/api/learning/progress", app.getProgress)
	router.POST("/api/learning/lessons/:lessonId/complete", app.completeLesson)

	log.Printf("Sinalando API listening on :%s", port)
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

	c.JSON(http.StatusCreated, gin.H{"user": gin.H{"id": created.ID.Hex(), "name": created.Name, "email": created.Email}})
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

	c.JSON(http.StatusOK, gin.H{"user": gin.H{"id": stored.ID.Hex(), "name": stored.Name, "email": stored.Email}})
}

func (app *application) me(c *gin.Context) {
	claims, ok := app.tokenClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "sessão não encontrada"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": gin.H{
		"id":    claims.Subject,
		"name":  claims.Name,
		"email": claims.Email,
	}})
}

func (app *application) logout(c *gin.Context) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     "sinalando_token",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   app.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
	c.Status(http.StatusNoContent)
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
		Name:     "sinalando_token",
		Value:    token,
		Path:     "/",
		MaxAge:   int(app.jwtExpiration.Seconds()),
		HttpOnly: true,
		Secure:   app.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
}

func (app *application) tokenClaims(c *gin.Context) (*tokenClaims, bool) {
	cookie, err := c.Request.Cookie("sinalando_token")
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
