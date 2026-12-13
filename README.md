# Aromática del Sur

Sitio estático original, conservado byte por byte en `index.html`.

## Coolify

Crear una aplicación desde el repositorio público `https://github.com/jm181987/aromatica-del-sur`, rama `main`. Seleccionar Dockerfile como build pack, directorio base `/`, ubicación `/Dockerfile` y puerto interno `80`. Configurar el dominio HTTPS y desplegar. El contenedor Nginx sirve la página original.

## PostgreSQL

La primera versión no requiere base de datos. Cuando exista un backend, configurar `DATABASE_URL` como secreto de ejecución (no de compilación) en Coolify. Usar `.env.example` como referencia. No incluir credenciales en Git, HTML, Dockerfile ni JavaScript del navegador. Verificar TLS y permisos de acceso con el proveedor antes de conectar. No se han ejecutado migraciones.

## Prueba local

```sh
docker build -t aromatica-del-sur .
docker run --rm -p 8080:80 aromatica-del-sur
```

Abrir `http://localhost:8080`.
