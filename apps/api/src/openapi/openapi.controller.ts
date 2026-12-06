// A6 (MVP H3) OpenAPI v0 docs.
// GET /docs -> HTML (Swagger UI from unpkg, JSON link works without JS).
// GET /docs/openapi.json -> the exported document.
import { Controller, Get, Header } from '@nestjs/common';
import { openApiV0 } from './openapi-v0';

const SWAGGER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Studio VMS API — OpenAPI v0</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <h1>Studio VMS API</h1>
  <p>OpenAPI v0 document: <a href="/docs/openapi.json">/docs/openapi.json</a></p>
  <noscript>JavaScript is disabled. The raw OpenAPI v0 JSON is available at <a href="/docs/openapi.json">/docs/openapi.json</a>.</noscript>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.addEventListener('load', function () {
      window.ui = SwaggerUIBundle({ url: '/docs/openapi.json', dom_id: '#swagger-ui' });
    });
  </script>
</body>
</html>`;

@Controller('docs')
export class OpenApiController {
  @Get('openapi.json')
  openapiJson(): typeof openApiV0 {
    return openApiV0;
  }

  @Get()
  @Header('Content-Type', 'text/html')
  docs(): string {
    return SWAGGER_HTML;
  }
}
