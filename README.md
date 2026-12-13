# Aromática del Sur

Tienda web de Aromática del Sur. El sitio original se conserva en `index.html`. Actualmente se sirve mediante Nginx en un contenedor Docker.

## Despliegue en Coolify

Crear o mantener una aplicación con estos valores:

| Parámetro | Valor actual |
| --- | --- |
| Repositorio | https://github.com/jm181987/aromatica-del-sur |
| Rama | `main` |
| Build pack | Dockerfile |
| Directorio base | `/` |
| Dockerfile | `/Dockerfile` |
| Puerto interno | `80` |

Configurar el dominio HTTPS y desplegar. El contenedor Nginx sirve la página original y su imagen social.

## PostgreSQL

La variable de entorno `DATABASE_URL` ya fue configurada en Coolify, según confirmación del responsable del proyecto. La conexión desde la aplicación todavía no está implementada ni verificada en producción: el Dockerfile actual únicamente ejecuta Nginx.

### Estado de la integración

- [x] Variable `DATABASE_URL` agregada en Coolify (confirmación del responsable).
- [ ] Incorporar el backend Node.js y el cliente PostgreSQL.
- [ ] Actualizar el Dockerfile para ejecutar el backend y servir la tienda existente.
- [ ] Ajustar el puerto interno de Coolify al del nuevo backend (propuesto: `8080`).
- [ ] Desplegar y comprobar la conexión real.
- [ ] Definir y aplicar migraciones de datos cuando sean necesarias.

### Configuración segura

- Usar la URL interna de PostgreSQL si la aplicación y la base de datos comparten una red accesible en Coolify.
- Mantener `DATABASE_URL` como secreto de ejecución (runtime), no de compilación.
- Usar `.env.example` como referencia, sin incluir credenciales reales.
- No publicar contraseñas ni URLs con credenciales en Git, HTML, Dockerfile, JavaScript del navegador o registros.
- Verificar TLS según el entorno y los permisos del usuario de base de datos. No exponer PostgreSQL a Internet innecesariamente.
- No crear ni modificar tablas existentes sin revisar el esquema y preparar las migraciones correspondientes.

### Comprobación prevista

Una vez incorporado y desplegado el backend, abrir `/api/health/db` en el dominio de la tienda. El endpoint propuesto debe realizar una consulta real a PostgreSQL (por ejemplo, `SELECT 1`) y devolver HTTP 200 si funciona:

```json
{"database":"connected"}
```

En caso de fallo debe devolver un estado de error sin revelar credenciales ni detalles internos. Este endpoint aún no existe en la rama actual. Configurar la variable de entorno por sí solo no demuestra que la conexión funcione.

## Prueba local (versión actual)

```sh
docker build -t aromatica-del-sur .
docker run --rm -p 8080:80 aromatica-del-sur
```

Abrir `http://localhost:8080`. Esta prueba valida el sitio estático, no la conexión a PostgreSQL.

## Próximos pasos

Completar la integración del backend, verificar la conexión y definir el esquema para productos, stock, clientes y pedidos según las necesidades del negocio, preservando la tienda existente.
