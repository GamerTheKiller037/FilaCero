# FilaCero

Prototipo funcional del MVP de **FilaCero**, una página web para pedir por adelantado en la cafetería de la escuela y recoger sin hacer fila.

Proyecto Final Integrador.

## ¿Qué hace?

**Vista del estudiante**
- Registro con nombre, correo institucional y aceptación del aviso de privacidad.
- Menú con precios, filtros por categoría y productos agotados.
- Carrito con cantidades y total.
- Elección del horario para recoger, con cupo máximo por horario. Si ya no quedan horarios en el día, el pedido se programa para el siguiente día hábil.
- Número de pedido, seguimiento del estado y aviso cuando el pedido está listo.
- Encuesta de satisfacción de cinco preguntas al recibir el pedido.

**Panel de la cafetería**
- Acceso con PIN. El PIN de demostración es `2468` y se cambia en `js/app.js`.
- Pedidos agrupados por día y horario.
- Cambio de estado: recibido, en preparación, listo y entregado.
- Ajuste del cupo de pedidos por horario.
- Marcar productos como agotados o disponibles.

**Indicadores del piloto**
- Adopción, reducción del tiempo de espera, recompra, puntualidad, satisfacción y pedidos terminados, cada uno con su meta.
- Captura de estudiantes invitados y de los tiempos medidos con cronómetro en la fila normal.
- Descarga de los pedidos y las encuestas en CSV para analizarlos en Excel o Google Sheets.

Los indicadores se calculan solo con los datos que se registren en la plataforma. El prototipo no trae datos de ejemplo.

## Tecnologías

- HTML, CSS y JavaScript sin frameworks ni dependencias.
- `localStorage` del navegador para guardar usuarios, pedidos y encuestas.
- API de Notificaciones del navegador para el aviso de pedido listo.
- Se puede publicar gratis con GitHub Pages.

## Cómo probarlo

1. Abre `index.html` en el navegador o entra al enlace de GitHub Pages.
2. En la pestaña **Estudiante**, regístrate, agrega productos, elige un horario y confirma.
3. Abre otra pestaña del mismo navegador, entra a **Cafetería** con el PIN y cambia el estado del pedido. La pestaña del estudiante se actualiza sola y muestra el aviso.
4. Al marcar el pedido como entregado, al estudiante le aparece la encuesta.
5. Revisa los resultados en **Indicadores**.

## Publicar con GitHub Pages

En el repositorio: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / root → Save**. En uno o dos minutos queda disponible en `https://USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Limitación del prototipo

Como los datos se guardan en el navegador, la vista del estudiante y la de la cafetería solo comparten información si se usan en el **mismo navegador y equipo**. Esto sirve para demostrar el flujo completo. Para un piloto con varios celulares, el siguiente paso es cambiar `cargar()` y `guardar()` en `js/app.js` por una base de datos en la nube como Firebase Firestore o Supabase.

## Estructura

```
index.html      Estructura de las tres vistas y los diálogos
css/styles.css  Estilos, pensados primero para celular
js/app.js       Lógica: menú, carrito, horarios, pedidos, panel e indicadores
```
