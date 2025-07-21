FROM node:20

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

COPY prisma/migrations_docker /app/prisma/migrations

EXPOSE 3001

CMD ["npm","run","start:prod"]