# Cómo se trabaja un pedido

## Antes de escribir código

Lee el pedido completo y busca en el repo si ya existe algo parecido.

Escribe para ti un plan corto: archivos que tocas, reglas que cambian y pruebas que faltan.

## Tamaño de los cambios

Haz el cambio más chico que cumple el pedido completo.

Si para hacerlo bien hay que mover código que ya existe, muévelo en el mismo cambio. No dejes dos versiones.

## Pruebas primero en los errores

Para corregir un error, escribe primero una prueba que falle por ese error. Después corrige.

La prueba se queda en el repo.

## Qué se entrega

Código, pruebas y documentación al día en el mismo cambio.

`npm run check` en verde. Si algo no se pudo hacer, dilo claro al final.

## Cuándo pedir ayuda

Si el pedido contradice una regla de esta documentación, gana el pedido, y se actualiza la regla.

Si dos reglas se contradicen entre sí, sigue la más específica y corrige la otra.

## Dependencias

No se agregan paquetes. Lo que hace falta ya está: Hono, Zod, `node:sqlite`, `node:crypto` y Vitest.

## Cambios de regla

Cuando cambia una regla, busca todos los lugares que la usaban antes: código, pruebas y documentación.

Las pruebas de la regla vieja se actualizan. No se borran para que pase el check.

## Revisión final

Lee tu propio diff completo antes de terminar.

Pregúntate: ¿hay algo repetido?, ¿quedó algo sin uso?, ¿la documentación dice lo que hace el código?

## Receta: cambiar una regla de negocio

1. Encuentra la función que la calcula. Si hay más de una, primero júntalas.

2. Cambia el valor o el cálculo en ese lugar.

3. Decide qué pasa con los datos que ya existen. El pedido lo dice; si no, no cambian.

4. Actualiza las pruebas de la regla vieja.

5. Actualiza la fila en la tabla de reglas.

## Receta: corregir un error

1. Reproduce el error por HTTP en una prueba.

2. Busca la causa, no el síntoma: ¿por qué fue posible?

3. Corrige en la capa que tenía la responsabilidad.

4. Busca el mismo error en rutas parecidas.

5. Deja la prueba con un nombre que cuente el caso.

## Compatibilidad de la API

No se renombran ni se quitan campos de una respuesta sin que el pedido lo diga.

Agregar un campo está permitido. Cambiar el tipo de uno que ya existe, no.

Una ruta que ya existe conserva su código de estado.

## Decisiones

Si eliges entre dos caminos razonables, anota en una línea cuál y por qué, junto a la regla que afecta.

No abras documentos nuevos para una sola decisión.

## Límites de un pedido

No arregles cosas que el pedido no menciona, salvo que estorben para cumplirlo.

Si ves un problema ajeno al pedido, menciónalo al final en una línea.
