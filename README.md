# LibrasOn

Arquitetura inicial do LibrasOn com React no frontend, Go no backend e MongoDB como banco de dados. A organização segue o padrão do SpeakUp: cada camada possui seu próprio Dockerfile e todos os serviços são orquestrados pelo Compose na raiz.

## Stack

- **Frontend:** React, TypeScript e Vite
- **Backend:** Go, Gin e MongoDB Driver
- **Banco:** MongoDB 7
- **Infraestrutura:** Docker Compose, rede privada e volume persistente

## Executar

```bash
cp .env.example .env
docker compose up --build
```

A aplicação ficará disponível em `http://localhost:5173` e a API em `http://localhost:8080/api/health`.

Para encerrar os serviços:

```bash
docker compose down
```

Os dados do Mongo ficam no volume Docker `librason_mongodb_data`. Para removê-los também, use `docker compose down -v`.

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
