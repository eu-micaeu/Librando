up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

restart: down up

test:
	cd backend && go test ./...

frontend-build:
	cd frontend && npm run build
