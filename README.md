# LibrasOn

Arquitetura inicial do LibrasOn com React no frontend, Go no backend e MongoDB como banco de dados. A organização segue o padrão do SpeakUp: cada camada possui seu próprio Dockerfile e todos os serviços são orquestrados pelo Compose na raiz.

## Stack

- **Frontend:** React, TypeScript e Vite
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

## Executar em produção

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

O frontend de produção fica em `http://localhost:5174` e a API em `http://localhost:8081/api/health`. O Compose constrói e mantém as imagens `librason-frontend:prod` e `librason-backend:prod`.

Para encerrar a produção:

```bash
docker compose -f docker-compose.prod.yml down
```

Os dados ficam em volumes separados por ambiente. Para removê-los também, use `docker compose -f docker-compose.dev.yml down -v` ou o equivalente de produção.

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

Ao rodar fora do Compose, ajuste `MONGO_URI` para `mongodb://localhost:27017/librason`.
