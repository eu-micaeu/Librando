# Sinalando

Plataforma de ensino interativo de Libras pela webcam (`https://sinalando.com.br`), com React + TypeScript + MediaPipe no frontend, Go + Gin no backend e MongoDB como banco de dados.

## Stack

- **Frontend:** React, TypeScript, Vite e MediaPipe HandLandmarker (100% local no navegador)
- **Backend:** Go, Gin e MongoDB Driver
- **Banco:** MongoDB 7
- **Infraestrutura:** Docker Compose, rede privada e volume persistente

## Executar em desenvolvimento

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up --build
```

O frontend fica disponível em `http://localhost:5173` e a API em `http://localhost:8080/api/health`. O frontend usa Vite HMR e o backend usa Air: alterações em `frontend/src` atualizam o navegador e alterações em `backend` recompilam e reiniciam a API.

Para encerrar o ambiente de desenvolvimento:

```bash
docker compose -f docker-compose.dev.yml down
```

## Executar em produção (`https://sinalando.com.br`)

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

O frontend de produção fica em `http://localhost:5174` (para servir atrás de proxy HTTPS em `https://sinalando.com.br`) e a API em `http://localhost:8081/api/health`. O Compose constrói e mantém as imagens `sinalando-frontend:prod` e `sinalando-backend:prod`.

Para encerrar a produção:

```bash
docker compose -f docker-compose.prod.yml down
```

Os dados ficam em volumes separados por ambiente. Para removê-los também, use `docker compose -f docker-compose.dev.yml down -v` ou o equivalente de produção.

## Sessão do usuário e progresso

O login cria um JWT assinado com `JWT_SECRET` e o envia em um cookie `HttpOnly` chamado `sinalando_token`. O frontend não acessa o token diretamente: ele consulta a sessão em `GET /api/auth/me` e redireciona usuários autenticados para `/home`.

Rotas principais:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/learning/progress`
- `POST /api/learning/lessons/:lessonId/complete`

## Desenvolvimento local

Backend:

```bash
cd backend
go mod tidy
go run ./cmd/api
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Ao rodar fora do Compose, ajuste `MONGO_URI` para `mongodb://localhost:27017/sinalando`.
