# Convenciones

## Validar en la frontera
Todo lo que entra por HTTP se valida antes de llegar al servicio. Una entrada inválida responde 400, nunca 500.
Prueba también valores que ni siquiera tienen el formato: `ayer` además de `2026-02-30`.

## No repetir
Antes de escribir una función de apoyo, busca si ya existe. La segunda vez que la necesitas, la compartes.

## Pruebas
Cada cambio trae su prueba. Se prueba lo que ve el usuario, no los detalles internos.

## Nombres
[Idioma, estilo de nombres y formato de fechas de tu proyecto.]
