# Yassira Studio

Aplicación web construida con React, Vite, Bootstrap y Firebase.

## Desarrollo local

```bash
npm install
npm run web
```

Vite muestra la dirección local en la terminal. Para generar una versión de producción:

```bash
npm run build
npm run preview
```

## Firebase

La aplicación lee la configuración pública de Firebase de las variables `EXPO_PUBLIC_FIREBASE_*` del archivo `.env` existente. Estas variables son configuración de cliente, no credenciales privadas. Agrega el dominio de publicación a los dominios autorizados de Firebase Authentication.

Las rutas de React usan fallback a `index.html`; activa la reescritura de rutas en el proveedor de hosting al desplegar.

## Instalar en iPhone

Publica la aplicación en un dominio HTTPS. En el iPhone, abre ese dominio en Safari, toca **Compartir** y selecciona **Añadir a pantalla de inicio**. El icono y el modo de pantalla completa se configuran para abrir la app como PWA. Para consultar o modificar datos de Firebase se necesita conexión a internet.
