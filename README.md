# Aromática del Sur

Tienda y CMS administrable en español. El HTML original se mantiene como plantilla para preservar el diseño, las imágenes y las secciones originales. Node.js/Express genera la tienda usando contenido persistido en PostgreSQL.

## Administración

Ruta: `/admin`. El acceso es privado mediante correo y contraseña configurados en el servidor.

- Catálogo: crear, editar, ordenar, desactivar y eliminar productos; cambiar precios (ARS), imágenes, descripciones, ingredientes, instrucciones, presentación y botones.
- Promociones: configurar descuentos fijos por grupos de dos y tres productos. El constructor calcula el total de los productos elegidos y aplica la mejor combinación de descuentos sin superar el subtotal.
- Contacto: WhatsApp, teléfono visible e Instagram.
- Contenido: textos por fragmentos de las secciones existentes, imágenes, enlaces y metadatos SEO.
- Diseño: mostrar/ocultar secciones y añadir CSS personalizado.
- Publicar cambios: actualización persistente con control de revisión para evitar sobrescribir cambios concurrentes; vista de la tienda publicada.

Las fotos originales se importan desde la plantilla. Las nuevas fotos pueden proporcionarse mediante URL HTTPS o carga JPG/PNG/WebP/GIF de hasta 2 MB por archivo. Las cargas se guardan dentro del documento JSONB en PostgreSQL. El límite total por publicación es 20 MB.

El constructor conserva el flujo de compra por WhatsApp. No implementa pagos, registro automático de ventas ni inventario cuantitativo. El editor no crea plantillas arbitrarias ni ejecuta JavaScript ingresado desde administración.

## Despliegue en Coolify

1. Usar el repositorio `jm181987/aromatica-del-sur` y la rama que contiene el CMS (revisar el PR antes de integrar en main).
2. Build pack Dockerfile, directorio base `/`, Dockerfile `/Dockerfile`, puerto interno **8080**. La versión anterior de Nginx usaba 80.
3. Configurar HTTPS y las siguientes variables como secretos de ejecución, no de compilación:

| Variable | Uso |
| --- | --- |
| DATABASE_URL | Conexión PostgreSQL, ya configurada según el responsable. Verificar credenciales y red. |
| ADMIN_EMAIL | Correo del administrador acordado, configurar privadamente. |
| ADMIN_PASSWORD | Contraseña del administrador; usar una clave única y fuerte. |
| PUBLIC_ORIGIN | URL HTTPS exacta de la tienda, sin ruta. |
| DB_CA_CERT | Opcional: certificado CA del proveedor PostgreSQL para validar TLS. |

No incluir credenciales reales en Git. Se recomienda rotar las que se hayan compartido fuera del gestor de secretos. TLS de PostgreSQL se verifica de forma predeterminada: utilizar un nombre de host que coincida con el certificado y la CA del proveedor. No desactivar TLS para una conexión por Internet. `DB_SSL=disable` solo es apropiado para pruebas locales o redes privadas confiables.

4. Hacer copia de seguridad de la base de datos y confirmar que el usuario dispone de permisos CREATE TABLE, SELECT, INSERT, UPDATE y DELETE para las tablas nuevas.
5. Desplegar y comprobar `/api/health/db` (HTTP 200 y `{"database":"connected"}`), luego abrir `/admin` e iniciar sesión. `/healthz` comprueba solo que el proceso HTTP está activo.

### Persistencia y seguridad

Al primer acceso, se crean de forma no destructiva las tablas `aromatica_cms_site_v1` (contenido y revisión) y `aromatica_cms_sessions_v1` (sesiones con vencimiento), y se importa el catálogo original si no existe contenido guardado. No se borran ni se alteran tablas ajenas. La inicialización se realiza en una transacción. La sesión utiliza un token aleatorio almacenado como hash, cookie HttpOnly, SameSite Strict y Secure en HTTPS. Se validan origen, solicitudes JSON, credenciales y URLs; hay limitación de intentos de acceso. La contraseña se obtiene del entorno, nunca del código. Cambiarla y redesplegar invalida las sesiones anteriores.

La conexión real y los permisos del proveedor deben comprobarse desde Coolify. Si la base de datos no está disponible, la tienda responde 503 en lugar de publicar precios antiguos.

## Pruebas locales

Node.js 22 y PostgreSQL disponibles. Configurar las variables mediante el entorno; usar PUBLIC_ORIGIN=http://localhost:8080 para desarrollo. Para PostgreSQL local sin TLS, DB_SSL=disable.

```sh
npm install
npm test
npm start
```

El workflow de GitHub Actions prueba la plantilla, las promociones, edición, validación y una instancia PostgreSQL temporal; no usa la base de producción. Revisar su resultado antes de publicar.
