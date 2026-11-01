# ModasLa34 · Inventario y Punto de Venta

Sistema de inventario y punto de venta para la tienda **ModasLa34** (Calle 34 16 40 · Tel. 3208049635 · Ropa de Dama y Caballero).

> **Importante:** el sistema genera únicamente un **comprobante interno de venta** (numeración propia `INT-0001`, `INT-0002`…). **No es factura electrónica ni documento fiscal** y no incluye ninguna integración con la DIAN ni tributaria. Cada comprobante lo indica en su texto.

## Funcionalidades

- Login de usuarios (roles **admin** y **vendedor**).
- Categorías (Dama, Caballero y las que agregues) · Productos · Variantes por talla y color, cada una con **código de barras único**, stock, stock mínimo y precio opcional.
- Inventario: entradas, salidas, ajustes por conteo físico, historial de movimientos y alertas de stock bajo.
- Punto de venta: escanear con lector USB (actúa como teclado), carrito, total, y registro de la venta con **descuento de stock automático** (transacción en la base de datos, sin vender de más).
- Comprobante interno en **PDF**: ticket 80 mm, ticket 58 mm o A4, para descargar o imprimir.
- Etiquetas con código de barras (CODE128, 50 × 30 mm) para imprimir.
- Reportes: ventas por día, productos más vendidos, stock bajo.

| Rol | Acceso |
|---|---|
| **admin** | Todo: dashboard, productos, categorías, inventario, reportes, caja y comprobantes |
| **vendedor** | Solo Punto de Venta y Comprobantes |

## Decisiones técnicas

- **React + Vite + TypeScript** (no Next.js): es una app interna de una sola tienda, sin SEO ni renderizado en servidor; Vite es más simple, rápido y se despliega como archivos estáticos.
- **PDF en el navegador (jsPDF)** (no impresora térmica directa por ESC/POS): el mismo PDF se imprime en una térmica de 58/80 mm o en una impresora normal, sin drivers ni software extra.
- **Lógica crítica en la base de datos**: la venta (`registrar_venta`) y los movimientos de stock (`ajustar_stock`) son funciones SQL transaccionales con bloqueo de filas. Así el stock nunca queda inconsistente aunque haya dos cajas vendiendo o falle la conexión a mitad de una venta.
- **Seguridad con RLS**: ni siquiera con la anon key un usuario sin sesión puede leer o escribir datos; el vendedor no puede modificar productos ni inventario.

## Estructura del proyecto

```
modaslala34/
├── supabase/
│   └── schema.sql            # Tablas, índices, RLS, funciones RPC, reportes y datos semilla
├── public/_redirects         # Reglas SPA para Netlify
├── src/
│   ├── main.tsx · App.tsx    # Arranque y rutas
│   ├── index.css             # Tailwind + clases reutilizables
│   ├── lib/
│   │   ├── supabase.ts       # Cliente de Supabase
│   │   ├── config.ts         # Datos de la tienda y leyenda del comprobante
│   │   ├── format.ts         # Moneda COP, fechas, mensajes de error
│   │   ├── pdf.ts            # Generador del comprobante (ticket 80/58 mm y A4)
│   │   └── labels.ts         # Etiquetas con código de barras
│   ├── types/index.ts        # Tipos TypeScript
│   ├── services/             # Acceso a Supabase (categorías, productos, variantes, inventario, ventas, reportes)
│   ├── context/AuthContext.tsx
│   ├── components/           # Layout, ProtectedRoute, ui (Modal, Alert…)
│   └── pages/                # Login, Dashboard, Categorias, Productos, Variantes,
│                             # Inventario, POS, Comprobantes, Comprobante, Reportes
├── .env.example · .gitignore · vercel.json
└── package.json · vite.config.ts · tailwind.config.js · tsconfig.json
```

## Requisitos

- [Node.js](https://nodejs.org) 18 o superior (incluye `npm`)
- [Git](https://git-scm.com)
- Una cuenta gratuita en [Supabase](https://supabase.com)
- Una cuenta en [GitHub](https://github.com)

## 1. Crear el proyecto en Supabase

1. Entra a <https://supabase.com> → **New project**. Elige nombre (ej. `modaslala34`), una contraseña para la base de datos (guárdala) y la región más cercana. Espera a que termine de crearse.
2. Ve a **SQL Editor → New query**, pega **todo** el contenido de `supabase/schema.sql` y pulsa **Run**. Debe terminar con `Success`. Esto crea tablas, seguridad (RLS), funciones y los datos de ejemplo (categorías Dama y Caballero y la "Blusa Manga Corta" con 4 variantes). Ejecútalo una sola vez.
3. Ve a **Authentication → Users → Add user → Create new user**. Escribe tu correo y una contraseña y marca **Auto Confirm User**. **El primer usuario que se crea queda automáticamente como `admin`.** Los siguientes quedan como `vendedor`.
4. **Recomendado:** en **Authentication → Sign In / Providers → Email**, desactiva **Allow new users to sign up**, para que nadie pueda registrarse por su cuenta. Los usuarios los creas tú desde el panel.
5. Ve a **Project Settings → API** y copia:
   - **Project URL**
   - **anon public key** (la clave pública; *nunca* uses la `service_role` en el frontend)

### Cambiar el rol de un usuario (opcional)

En el SQL Editor:

```sql
update public.profiles set rol = 'admin' where id = (select id from auth.users where email = 'correo@ejemplo.com');
```

## 2. Correr el proyecto localmente

```bash
# 1. Instalar dependencias
npm install

# 2. Crear el archivo de variables de entorno
cp .env.example .env
#    Abre .env y pega tu Project URL y tu anon key

# 3. Iniciar en modo desarrollo
npm run dev
```

Abre <http://localhost:5173>, inicia sesión con el usuario que creaste y listo.

Otros comandos: `npm run build` (compila a `dist/`) · `npm run preview` (prueba el build) · `npm run typecheck`.

> Las variables empiezan con `VITE_` porque Vite solo expone al navegador las que llevan ese prefijo: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

## 3. Flujo de uso recomendado

1. **Categorías** → revisa Dama / Caballero y agrega las que necesites.
2. **Productos** → crea el producto (nombre, categoría, precio base).
3. **Variantes** (botón en cada producto) → agrega talla/color. Puedes **escanear** el código que ya trae la prenda o pulsar **Generar** para crear uno interno e **imprimir la etiqueta** y pegarla.
4. **Inventario** → registra entradas cuando llegue mercancía, o ajusta por conteo físico.
5. **Punto de Venta** → deja el cursor en el campo de escaneo, pasa el lector por cada prenda, elige método de pago y **Cobrar**. Se abre el comprobante para **imprimir o descargar**.
6. **Reportes** → ventas por día, más vendidos y stock bajo.

Con los datos semilla puedes probar de inmediato escribiendo/escaneando estos códigos en el POS: `MLA34000001`, `MLA34000002`, `MLA34000003`, `MLA34000004`.

**Lector de código de barras USB:** funciona como teclado; solo conéctalo y escanea con el cursor en el campo del POS (envía el código seguido de Enter). No requiere configuración.

**Imprimir en térmica:** en el comprobante elige *Ticket 80 mm* o *58 mm* → **Imprimir**. En el diálogo de impresión del navegador selecciona tu impresora, tamaño de papel del rollo y márgenes "Ninguno".

## 4. Subir el proyecto a GitHub

1. En GitHub crea un repositorio vacío (**New repository**, por ejemplo `modaslala34-pos`; no marques "Add README").
2. En la carpeta del proyecto:

```bash
git init
git add .
git commit -m "Sistema de inventario y punto de venta ModasLa34"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/modaslala34-pos.git
git push -u origin main
```

El `.gitignore` ya excluye `node_modules`, `dist` y `.env`, así que tus llaves **no** se suben. Antes del commit verifica con `git status` que `.env` no aparezca.

## 5. Desplegar (Vercel o Netlify, gratis)

**Vercel**
1. <https://vercel.com> → **Add New → Project** → importa el repositorio de GitHub.
2. Framework: *Vite* (lo detecta solo). Build: `npm run build`, salida: `dist`.
3. En **Environment Variables** agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**. El archivo `vercel.json` ya incluye la regla para que las rutas funcionen al recargar.

**Netlify**
1. <https://app.netlify.com> → **Add new site → Import an existing project** → elige el repositorio.
2. Build command: `npm run build` · Publish directory: `dist`.
3. En **Site configuration → Environment variables** agrega las mismas dos variables. `public/_redirects` ya trae la regla de rutas.

Después, en Supabase → **Authentication → URL Configuration**, agrega la URL de tu sitio desplegado en *Site URL*.

## Seguridad: qué recordar

- La **anon key** es pública por diseño; la protección real son las políticas **RLS** del script SQL.
- No subas `.env` ni uses la `service_role` key en el frontend.
- Desactiva el registro público de usuarios (paso 1.4).
- Haz copias de seguridad desde Supabase → **Database → Backups** (los planes gratuitos tienen opciones limitadas; exporta periódicamente si el negocio depende de estos datos).

## Solución de problemas

| Problema | Causa / solución |
|---|---|
| Pantalla "Falta configurar Supabase" | Falta `.env` o tiene los valores de ejemplo. Reinicia `npm run dev` tras editarlo. |
| "Tu usuario no tiene un perfil" | El usuario se creó antes de ejecutar el SQL. Ejecuta `schema.sql` y vuelve a crear el usuario, o inserta su fila en `profiles`. |
| Login correcto pero no veo datos | Revisa que `schema.sql` terminó sin errores y que tu usuario tiene fila en `profiles`. |
| "Stock insuficiente" al cobrar | Otro usuario vendió la prenda o el stock cambió; actualiza el carrito. |
| No se puede eliminar un producto/variante | Ya tiene ventas asociadas: márcalo como **inactivo** en lugar de eliminarlo. |
| El lector escribe pero no agrega | Asegúrate de que el cursor esté en el campo del POS y que el lector envíe *Enter* al final. |
