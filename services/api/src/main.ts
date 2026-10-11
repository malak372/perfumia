import {
  ValidationPipe,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import { NestFactory } from '@nestjs/core';

import {
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';

import helmet from 'helmet';

import { AppModule } from './app.module.js';

import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

/**
 * Bootstraps the PERFUMIA NestJS application.
 *
 * Responsibilities:
 * - Create the application with raw-body support for Stripe webhooks.
 * - Configure Helmet, CORS, validation, exception handling, and Swagger.
 * - Start the HTTP server on the configured port.
 *
 * @author All Team
 */
async function bootstrap() {
  const app =
    await NestFactory.create(
      AppModule,
      {
        rawBody: true,
      },
    );

  app.enableShutdownHooks();

  const config =
    app.get(ConfigService);

  const port =
    config.get<number>(
      'PORT',
      3000,
    );

  app.use(
    helmet(),
  );

  // Only explicitly trusted frontends may call the public API.
  // Always include the published PERFUMIA Firebase domains even if an old
  // Railway CORS_ORIGINS setting contains only the localhost development URL.
  const allowedOrigins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://perfumia-336c3.web.app',
    'https://perfumia-336c3.firebaseapp.com',
    ...(
      config.get<string>('CORS_ORIGINS', '') ?? ''
    ).split(',').map((origin) => origin.trim()).filter(Boolean),
  ]);

  app.enableCors({
    origin: (
      origin,
      callback,
    ) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (
        allowedOrigins.has(
          origin,
        )
      ) {
        callback(null, true);
        return;
      }

      callback(
        new Error(
          'Origin not allowed by CORS',
        ),
        false,
      );
    },

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Guest-Token',
      'X-Hardware-Key',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(
    new HttpExceptionFilter(),
  );

  const swaggerConfig =
    new DocumentBuilder()
      .setTitle(
        'PERFUMIA API',
      )
      .setDescription(
        'PERFUMIA backend API',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        'access-token',
      )
      .build();

  const document =
    SwaggerModule.createDocument(
      app,
      swaggerConfig,
    );

  SwaggerModule.setup(
    'docs',
    app,
    document,
  );

  await app.listen(port, '0.0.0.0');

  console.log(
    `PERFUMIA API: http://localhost:${port}`,
  );

  console.log(
    `Swagger: http://localhost:${port}/docs`,
  );
}

bootstrap();