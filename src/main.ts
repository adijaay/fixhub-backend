import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';
import { ValidationPipe } from '@nestjs/common';
// import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn'],
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
  }));

  const environment = process.env.ENVIRONMENT || 'prod';

  app.enableCors({
    origin:
      environment === 'dev'
        ? [
          'http://localhost:3000',
          'http://localhost:3002',
          'http://127.0.0.1:3000',
          'http://127.0.0.1:3002',
          'https://fixhub.peruri.co.id',
          'http://10.30.11.150:3003',
          'http://10.30.11.150:3005',
          'http://10.30.11.150:3006',
        ]
        : ['https://fixhub.peruri.co.id', 'http://10.30.11.150:3000'],
    credentials: true,
  });


  // app.use(bodyParser.urlencoded({ extended: true }));
  // app.use(bodyParser.json());

  // Middleware untuk menyajikan file statis
  // app.useStaticAssets(join(__dirname, '..', '..', 'public'), {
  //   prefix: '/',
  // });
  // app.setGlobalPrefix('api');

  const port = parseInt(process.env.PORT, 10) || 3001;

  await app.listen(port);
}

bootstrap();
