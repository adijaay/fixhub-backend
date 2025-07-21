import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';
import { ValidationPipe } from '@nestjs/common';
// import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';
// import * as bodyParser from 'body-parser';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn'],
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  // Enable CORS
  // app.enableCors();
  app.enableCors({
    origin: '*',
  });

  // app.use(bodyParser.urlencoded({ extended: true }));
  // app.use(bodyParser.json());

  // Middleware untuk menyajikan file statis
  // app.useStaticAssets(join(__dirname, '..', '..', 'public'), {
  //   prefix: '/',
  // });
  app.setGlobalPrefix('api');

  await app.listen(3001);
}

bootstrap();
