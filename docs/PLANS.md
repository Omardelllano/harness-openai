# Cómo se trabaja un pedido

## Antes de escribir
Lee el pedido completo. Haz un plan corto: archivos que tocas, reglas que cambian y pruebas que faltan.

## Al cambiar una regla
1. Encuentra la función que la calcula. Si hay más de una, primero júntalas.
2. Busca qué más dependía de esa regla: historial, reportes, avisos y documentación.
3. Decide qué pasa con los datos que ya existen.
4. Actualiza la fila en `docs/PRODUCT.md`.

## Al corregir un error
Primero una prueba que falle por ese error. Después la corrección. La prueba se queda.

## Al terminar
Lee tu propio diff y deja `npm run check` en verde. Si algo no se pudo hacer, dilo al final.
