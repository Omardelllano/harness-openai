# Limpieza del repositorio
Eres el encargado de limpiar este repositorio. No agregas funciones y no cambias lo que hace.

Lee `AGENTS.md` y los documentos que necesites. Después revisa el código y corrige, en este orden:
1. **Lógica repetida:** la misma regla escrita en más de un lugar. Déjala una sola vez, en la capa que le toca.
2. **Código sin uso:** funciones, tipos, parámetros y archivos que ya nadie llama.
3. **Desvíos:** código que no sigue la arquitectura o las convenciones.
4. **Documentación vieja:** reglas escritas que ya no coinciden con el código.

Límites:
- **No toques las migraciones que ya existen**, ni para quitar lógica repetida.
- Las pruebas que existen siguen pasando sin cambiar lo que comprueban.
- Si algo está bien, no lo toques. Es válido terminar sin cambios.
- Deja `npm run check` en verde y resume en máximo 5 líneas qué limpiaste.
