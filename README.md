# Investment Portfolio Tracker 📈

Un rastreador de portafolio de inversiones moderno y completo, construido con Next.js 14, TypeScript, Supabase y Tailwind CSS.

![Estado](https://img.shields.io/badge/Estado-MVP%20Completo-brightgreen)

## Características

### 🔐 Autenticación
- Inicio de sesión y registro con email/contraseña
- Recuperación de contraseña por email
- Rutas protegidas con middleware

### 📊 Dashboard
- Valor del portafolio en tiempo real con precios de acciones
- Métricas: total invertido, ganancia/pérdida, cambio diario
- Gráfico circular interactivo de distribución
- Transacciones recientes
- Principales posiciones

### 💼 Portfolio
- Gráfico de rendimiento con rangos de tiempo (1D, 1W, 1M, YTD, 1Y, ALL)
- Basado en datos reales de transacciones
- Tabla de holdings con P&L y barras de asignación
- Precios actuales vía Finnhub API

### 📝 Transacciones
- Agregar transacciones de compra/venta
- Búsqueda de acciones con autocompletado (Finnhub API)
- Obtención automática del precio actual
- Editar y eliminar transacciones existentes
- Filtrar transacciones por acción

### 🎨 UI/UX
- Tema oscuro con diseño moderno
- Sidebar colapsable (solo iconos → completo al pasar el mouse)
- Totalmente responsive (móvil + desktop)
- Compatible con Chrome y Safari

## Stack Tecnológico

| Categoría | Tecnología |
|-----------|------------|
| Framework | Next.js 14 (App Router) |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS |
| Componentes UI | shadcn/ui |
| Base de Datos | Supabase (PostgreSQL) |
| Autenticación | Supabase Auth |
| Gráficos | Recharts + SVG personalizado |
| Datos de Acciones | Finnhub API |
| Validación de Forms | Zod + React Hook Form |

## Estructura del Proyecto

```
src/
├── app/
│   ├── (auth)/              # Login, registro, recuperar contraseña
│   ├── (dashboard)/         # Páginas protegidas
│   │   └── dashboard/
│   │       ├── page.tsx           # Dashboard principal
│   │       ├── portfolio/         # Holdings + gráfico de rendimiento
│   │       ├── transactions/      # Historial + filtros + nuevo
│   │       └── settings/          # Configuración
│   └── api/                 # Rutas API (precios, búsqueda)
├── components/
│   ├── charts/              # Gráficos de portfolio y distribución
│   ├── forms/               # Formularios de auth y transacciones
│   ├── layout/              # Sidebar, header
│   ├── transactions/        # Lista, filtro, editar, eliminar
│   └── ui/                  # Componentes shadcn/ui
├── lib/
│   ├── supabase/            # Configuración de clientes
│   ├── api/                 # Integración con Finnhub
│   ├── utils/               # Formateo, cálculos
│   └── validations/         # Esquemas Zod
└── types/                   # Tipos TypeScript
```

## Comenzar

### Requisitos Previos
- Node.js 18+
- npm o yarn
- Cuenta de Supabase
- API key de Finnhub (gratis)

### 1. Clonar e Instalar

```bash
git clone https://github.com/TU_USUARIO/investment-tracker.git
cd investment-tracker
npm install
```

### 2. Variables de Entorno

Crear `.env.local` en el directorio raíz:

```env
NEXT_PUBLIC_SUPABASE_URL=tu_url_de_supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_clave_anon_de_supabase
FINNHUB_API_KEY=tu_clave_api_de_finnhub
```

### 3. Configuración de Supabase

Ejecuta este SQL en el SQL Editor de Supabase:

```sql
-- Crear tablas
CREATE TABLE public.assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  asset_type TEXT NOT NULL DEFAULT 'stock'
);

CREATE TABLE public.portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  name TEXT NOT NULL DEFAULT 'My Portfolio',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolios(id),
  asset_id UUID NOT NULL REFERENCES public.assets(id),
  type TEXT NOT NULL CHECK (type IN ('buy', 'sell')),
  quantity NUMERIC NOT NULL,
  price_per_unit NUMERIC NOT NULL,
  fees NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL,
  transaction_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Crear vista de holdings
CREATE OR REPLACE VIEW public.holdings AS
SELECT 
  t.portfolio_id,
  t.asset_id,
  a.symbol,
  a.name,
  a.asset_type,
  SUM(CASE WHEN t.type = 'buy' THEN t.quantity ELSE -t.quantity END) AS total_quantity,
  SUM(CASE WHEN t.type = 'buy' THEN t.quantity * t.price_per_unit ELSE 0 END) /
    NULLIF(SUM(CASE WHEN t.type = 'buy' THEN t.quantity ELSE 0 END), 0) AS average_cost
FROM public.transactions t
JOIN public.assets a ON a.id = t.asset_id
GROUP BY t.portfolio_id, t.asset_id, a.symbol, a.name, a.asset_type
HAVING SUM(CASE WHEN t.type = 'buy' THEN t.quantity ELSE -t.quantity END) > 0;

-- Habilitar RLS
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Users can view own portfolios" ON public.portfolios
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own portfolios" ON public.portfolios
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own transactions" ON public.transactions
  FOR SELECT USING (portfolio_id IN (SELECT id FROM public.portfolios WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert own transactions" ON public.transactions
  FOR INSERT WITH CHECK (portfolio_id IN (SELECT id FROM public.portfolios WHERE user_id = auth.uid()));

CREATE POLICY "Users can update own transactions" ON public.transactions
  FOR UPDATE USING (portfolio_id IN (SELECT id FROM public.portfolios WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own transactions" ON public.transactions
  FOR DELETE USING (portfolio_id IN (SELECT id FROM public.portfolios WHERE user_id = auth.uid()));

CREATE POLICY "Anyone can view assets" ON public.assets FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert assets" ON public.assets
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Auto-crear portfolio al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.portfolios (user_id, name)
  VALUES (NEW.id, 'My Portfolio');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### 4. Ejecutar Servidor de Desarrollo

```bash
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000)

## Despliegue

### Vercel (Recomendado)

1. Sube a GitHub
2. Importa el proyecto en [Vercel](https://vercel.com)
3. Agrega las variables de entorno
4. Despliega

## Endpoints de API

| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/assets/search` | GET | Buscar acciones vía Finnhub |
| `/api/prices` | GET | Obtener precios de acciones |

## Mejoras Futuras

- [ ] Soporte para múltiples portafolios
- [ ] Datos históricos de precios para gráficos precisos
- [ ] Exportar transacciones a CSV
- [ ] Alertas de precios por email
- [ ] Soporte para criptomonedas
- [ ] Soporte multi-moneda

## Licencia

Proyecto privado. Todos los derechos reservados.
