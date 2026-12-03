import serverless from 'serverless-http';
import { createBackendApp } from '../../app.js';

let expressHandlerPromise;

export const normalizeNetlifyPath = (path) => {
  const functionPath = (typeof path === 'string' ? path : '/')
    .replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '') || '/';

  if (functionPath === '/api' || functionPath.startsWith('/api/')) {
    return functionPath;
  }

  return functionPath === '/' ? '/api' : `/api${functionPath}`;
};

export const handler = async (event, context) => {
  if (!expressHandlerPromise) {
    expressHandlerPromise = createBackendApp({ enableSockets: false })
      .then(({ app }) => serverless(app));
  }

  const expressHandler = await expressHandlerPromise;
  const path = normalizeNetlifyPath(event.path || event.rawPath);

  return expressHandler({ ...event, path, rawPath: path }, context);
};
