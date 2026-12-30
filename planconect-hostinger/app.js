(function () {
  const STORAGE_KEY = "planconect_state_v3";

  const ROUTE_META = {
    bienvenida: { title: "Bienvenida", auth: false },
    login: { title: "Inicio de sesión", auth: false },
    registro: { title: "Registro", auth: false },
    "google-auth": { title: "Iniciar sesión con Google", auth: false },
    "verificar-correo": { title: "Verificar correo", auth: false },
    recuperar: { title: "Recuperar contraseña", auth: false },
    onboarding: { title: "Configuración inicial", auth: false },
    panel: { title: "Inicio", auth: true },
    "mi-negocio": { title: "Mi perfil", auth: true },
    diagnostico: { title: "Diagnóstico del negocio", auth: true },
    estrategia: { title: "Estrategia", auth: true },
    lineas: { title: "Líneas temáticas", auth: true },
    calendario: { title: "Calendario editorial", auth: true },
    generador: { title: "Crear publicación", auth: true },
    seguimiento: { title: "Seguimiento de resultados", auth: true },
    historial: { title: "Historial de planes", auth: true },
    planes: { title: "Mi Plan", auth: true },
    herramientas: { title: "Herramientas de Negocio", auth: true },
    activos: { title: "Herramientas de Negocio", auth: true },
    admin: { title: "PLANConect | ADMIN", auth: true, adminOnly: true }
  };

  const ADMIN_EMAILS = ["mariabarzola977@gmail.com", "planconectec@gmail.com", "soporte@planconect.com"];
  const DEFAULT_GOOGLE_CLIENT_ID = "735688124807-gs8eh2hhp3ajg41j12fp0jknnh9jgif3.apps.googleusercontent.com";

  function formatDateEs(d = new Date()) {
    const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    return `${String(d.getDate()).padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function parseEsDate(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s || s === "—" || s === "-") return null;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 0, 0, 0, 0);
    const months = {
      ene: 0, jan: 0, feb: 1, mar: 2, abr: 3, apr: 3, may: 4, jun: 5,
      jul: 6, ago: 7, aug: 7, sep: 8, oct: 9, nov: 10, dic: 11, dec: 11
    };
    const m = s.match(/^(\d{1,2})\s+([a-z]{3})\s+(\d{4})$/);
    if (!m || months[m[2]] === undefined) return null;
    return new Date(Number(m[3]), months[m[2]], Number(m[1]), 0, 0, 0, 0);
  }

  function getSubscriptionStatus() {
    const planId = String(state?.subscription || "Gratis").trim();
    const isPaid = !!planId && !["Gratis", "Free", "Sin plan"].includes(planId);
    const sm = state?.session?.subscriptionMeta || null;
    const renewalDate = sm?.renewalDate && sm.renewalDate !== "—" ? String(sm.renewalDate) : "—";
    if (!isPaid) {
      return { isPaid: false, renewalDate: "—", daysLeft: null, expiringSoon: false, expired: false };
    }
    let daysLeft = sm && sm.daysLeft !== null && sm.daysLeft !== undefined ? Number(sm.daysLeft) : null;
    const parsed = parseEsDate(renewalDate);
    if (parsed) {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      daysLeft = Math.round((parsed.getTime() - todayStart.getTime()) / 86400000);
    }
    return {
      isPaid: true,
      renewalDate,
      daysLeft,
      expiringSoon: daysLeft !== null && daysLeft >= 0 && daysLeft <= 5,
      expired: daysLeft !== null && daysLeft < 0
    };
  }

  function enforceLocalSubscriptionExpiry() {
    if (!state?.session?.loggedIn || state.session.role === "admin") return false;
    const status = getSubscriptionStatus();
    if (!status.isPaid || !status.expired) return false;
    const prevPlan = state.subscription;
    const msg = `Tu suscripción al plan ${displayPlanName(prevPlan)} venció el ${status.renewalDate} y pasó automáticamente al plan Free. PayPhone cobra por pago único (sin débito automático); puedes renovar cuando quieras.`;
    state.subscription = "Gratis";
    state.pendingExpiredNotice = msg;
    state.session.subscriptionMeta = {
      plan: "Gratis",
      renewalDate: "—",
      daysLeft: null,
      expiringSoon: false,
      expiredNotice: msg
    };
    state.ui = state.ui || {};
    state.ui.payphoneNotice = { type: "error", text: msg };
    const mainAcc = (state.adminData?.accounts || []).find(
      (a) => a.isMainDemo || a.businessName === state.business?.name
    );
    if (mainAcc) {
      mainAcc.plan = "Gratis";
      mainAcc.renewalDate = "—";
    }
    saveState();
    return true;
  }

  function getPayphoneNoticeDisplay(ppNotice) {
    if (!ppNotice) return null;
    if (ppNotice.text) {
      return {
        text: ppNotice.text,
        isError: ppNotice.type === "error" || ppNotice.status === "rejected" || ppNotice.status === "cancelled"
      };
    }
    if (ppNotice.status === "approved") {
      return {
        text: `Pago aprobado con PayPhone: tu plan ${displayPlanName(ppNotice.plan || state.subscription)} está activo${ppNotice.tx ? ` (Ref: ${ppNotice.tx})` : ""}.`,
        isError: false
      };
    }
    return {
      text: ppNotice.reason || "No se completó el pago con PayPhone.",
      isError: true
    };
  }

  function isAdminEmail(email) {
    const clean = (email || "").trim().toLowerCase();
    const extra = (typeof state !== "undefined" && state?.adminData?.adminEmails) || [];
    return ADMIN_EMAILS.includes(clean) || extra.some((e) => String(e || "").trim().toLowerCase() === clean);
  }

  function displayPlanName(planName) {
    if (!planName || planName === "Sin plan") return "Sin plan elegido";
    const cfg = (typeof state !== "undefined" && state?.adminData?.plansConfig?.[planName]) || null;
    if (cfg && cfg.title) return cfg.title;
    if (planName === "Gratis") return "Free";
    if (planName === "Pro") return "Emprendedor";
    return planName;
  }

  function getPlanPrice(planName) {
    const cfg = (state && state.adminData && state.adminData.plansConfig && state.adminData.plansConfig[planName]) || null;
    if (cfg && cfg.price !== undefined) return Number(cfg.price);
    const prices = (state && state.adminData && state.adminData.planPrices) || { Gratis: 0, "Básico": 5, Pro: 10, Premium: 20 };
    if (planName === "Free") return Number(prices.Free ?? prices.Gratis ?? 0);
    if (planName === "Emprendedor") return Number(prices.Emprendedor ?? prices.Pro ?? 10);
    return Number(prices[planName] ?? 0);
  }

  const BEAUTY_INSPIRATION = [
    {
      cat: "Salón",
      niche: "Salón de belleza",
      img: "assets/salon-balayage.jpg",
      network: "Instagram",
      format: "Reel",
      title: "Transformación de balayage en 12 s",
      caption: "Muestra el cabello antes, aplicación rápida y brillo final con CTA a citas."
    },
    {
      cat: "Uñas",
      niche: "Uñas acrílicas",
      img: "assets/nails-softgel.jpg",
      network: "TikTok",
      format: "Carrusel",
      title: "3 diseños minimalistas en tendencia",
      caption: "Tonos lavanda y rosa pastel ideales para citas de esta semana."
    },
    {
      cat: "Pestañas",
      niche: "Pestañas y cejas",
      img: "assets/lashes-brows.jpg",
      network: "Instagram",
      format: "Historia",
      title: "Cuidados clave las primeras 24 horas",
      caption: "Consejo breve después de lifting o laminado para fidelizar clientas."
    },
    {
      cat: "Skincare",
      niche: "Skincare y faciales",
      img: "assets/skincare-facial.jpg",
      network: "TikTok",
      format: "Reel",
      title: "Rutina glowy de 3 pasos en casa",
      caption: "Educa rápido con productos reales e invita a tu diagnóstico facial."
    },
    {
      cat: "Maquillaje",
      niche: "Maquillaje",
      img: "assets/makeup-bridal.jpg",
      network: "Instagram",
      format: "Reel",
      title: "Piel luminosa para graduaciones y eventos",
      caption: "Transición natural → glam de larga duración con agenda abierta."
    },
    {
      cat: "Temporada EC",
      niche: "Salón de belleza",
      img: "assets/seasonal-promo.jpg",
      network: "Instagram",
      format: "Historia",
      title: "Gift cards y combos de temporada en Ecuador",
      caption: "Impulsa reservas para Navidad, Fin de Año o Día de las Madres."
    }
  ];

  function getPlansCatalog() {
    const cfgMap = (state && state.adminData && state.adminData.plansConfig) || {};
    const base = [
      {
        id: "Gratis",
        title: "Free",
        badge: "Empieza hoy",
        pillBg: "#DCD2FA",
        pillColor: "#3A256B",
        price: `$${getPlanPrice("Gratis")}`,
        period: "para siempre",
        sub: "Prueba la plataforma sin riesgo",
        rec: false,
        btnText: "Empezar Free",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F4CE0" stroke-width="2"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z"/></svg>`,
        features: ["12,000 tokens IA / mes", "1 plan y calendario mensual", "8 ideas · 4 copys IA", "Pruebas limitadas de creación", "1 red social"]
      },
      {
        id: "Básico",
        title: "Básico",
        badge: "Inicial",
        pillBg: "#E4E9FC",
        pillColor: "#2A356B",
        price: `$${getPlanPrice("Básico")}`,
        period: "/ mes",
        sub: "Ordena tus publicaciones cada mes",
        rec: false,
        btnText: "Elegir Básico",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B55B5" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>`,
        features: ["45,000 tokens IA / mes", "20 ideas · 12 copys · 4 guiones", "Hasta 2 redes sociales", "Mejores horarios de publicación", "Exportación PDF"]
      },
      {
        id: "Pro",
        title: "Emprendedor",
        badge: "Más popular",
        pillBg: "#6F4CE0",
        pillColor: "#FFFFFF",
        price: `$${getPlanPrice("Pro")}`,
        period: "/ mes",
        sub: "El favorito para crecer cada mes",
        rec: true,
        btnText: "Elegir Emprendedor",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F4CE0" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9z"/></svg>`,
        features: ["120,000 tokens IA / mes", "40 ideas · 20 copys · 8 guiones", "Hasta 3 redes sociales", "Pilares, competencia y tendencias", "Exportar PDF y Excel"]
      },
      {
        id: "Premium",
        title: "Premium",
        badge: "Automatizado",
        pillBg: "#F6DCEB",
        pillColor: "#6B274C",
        price: `$${getPlanPrice("Premium")}`,
        period: "/ mes",
        sub: "Publicación directa y WhatsApp automático",
        rec: false,
        btnText: "Elegir Premium",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C366B" stroke-width="2"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>`,
        features: ["300,000 tokens IA / mes", "80 ideas · 40 copys · 16 guiones", "Subida de imagen + publicar en Instagram", "Recordatorios automáticos WhatsApp", "Hasta 5 redes y analíticas"]
      }
    ];
    const customPlans = Object.entries(cfgMap)
      .filter(([id]) => !["Gratis", "Básico", "Pro", "Premium"].includes(id))
      .map(([id, c]) => ({
        id,
        title: c.title || id,
        badge: c.badge || "Plan personalizado",
        pillBg: "#EAE4FA",
        pillColor: "#3A256B",
        price: `$${Number(c.price || 0)}`,
        period: Number(c.price || 0) === 0 ? "para siempre" : "/ mes",
        sub: c.sub || "Plan configurado por administración",
        rec: false,
        btnText: `Elegir ${c.title || id}`,
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F4CE0" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>`,
        features: Array.isArray(c.features) && c.features.length ? c.features : ["Plan personalizado"]
      }));
    return [...base, ...customPlans]
      .filter((p) => cfgMap[p.id]?.active !== false)
      .map((p) => {
        const over = cfgMap[p.id];
        if (!over) return p;
        return {
          ...p,
          title: over.title || p.title,
          price: `$${over.price !== undefined ? Number(over.price) : getPlanPrice(p.id)}`,
          sub: over.sub || p.sub,
          btnText: `Elegir ${over.title || p.title}`,
          features: Array.isArray(over.features) && over.features.length ? over.features : p.features
        };
      });
  }

  function getAvailableBusinessTypes() {
    const cats = state?.adminData?.categories;
    if (Array.isArray(cats) && cats.length) {
      const activeNames = cats.filter((c) => c.active !== false).map((c) => c.name).filter(Boolean);
      if (!activeNames.includes("Otro emprendimiento")) activeNames.push("Otro emprendimiento");
      if (activeNames.length) return activeNames;
    }
    return BUSINESS_TYPES;
  }

  const NAV_ITEMS = [
    { id: "panel", label: "Inicio" },
    { id: "mi-negocio", label: "Mi perfil" },
    { id: "estrategia", label: "Mi Estrategia" },
    { id: "calendario", label: "Calendario Editorial" },
    { id: "generador", label: "Crear publicación" },
    { id: "herramientas", label: "Herramientas de Negocio" },
    { id: "planes", label: "Mi Plan" }
  ];

  const BUSINESS_TYPES = [
    "Salón de belleza",
    "Uñas acrílicas",
    "Barbería",
    "Pestañas y cejas",
    "Skincare y faciales",
    "Maquillaje",
    "Spa",
    "Otro emprendimiento"
  ];
  const PLAN_LIMITS = {
    "": { ideas: 8, copys: 4, scripts: 2, tokens: 12000, networks: 1 },
    "Sin plan": { ideas: 8, copys: 4, scripts: 2, tokens: 12000, networks: 1 },
    Gratis: { ideas: 8, copys: 4, scripts: 2, tokens: 12000, networks: 1 },
    "Básico": { ideas: 20, copys: 12, scripts: 4, tokens: 45000, networks: 2 },
    Pro: { ideas: 40, copys: 20, scripts: 8, tokens: 120000, networks: 3 },
    Premium: { ideas: 80, copys: 40, scripts: 16, tokens: 300000, networks: 5 }
  };
  const PRICE_TIERS = ["Low-cost", "Medio", "Premium"];
  const SOCIAL_NETWORKS = ["Instagram", "TikTok", "Facebook", "WhatsApp Business"];
  const BRAND_TONES = ["Cercano", "Elegante", "Divertido", "Profesional"];
  const VISUAL_FORMATS = ["Reel", "Carrusel", "Historia", "Foto", "Video largo"];

  const NICHE_PROFILES = {
    salon: {
      key: "salon",
      label: "Salón de belleza",
      servicesText: "Corte, balayage, colorimetría, hidratación profunda y peinados",
      audienceText: "Mujeres que buscan un cabello sano, luminoso y asesoría personalizada",
      servicesCatalog: [
        { name: "Balayage + Hidratación profunda", price: "$65" },
        { name: "Corte con diseño y styling", price: "$22" },
        { name: "Botox / Recuperación capilar", price: "$38" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra transformaciones de color!",
        desc: "Publica un antes y después de tus trabajos del salón. Este tipo de contenido genera gran interacción y reservas.",
        img: "assets/salon.jpg",
        title: "Transformación de color y brillo",
        format: "Reel",
        line: "Antes y después",
        objective: "Mostrar resultados reales"
      },
      recommendations: [
        { tag: "Transformaciones", what: "Antes y después de color / servicio estrella", why: "Prueba visual inmediata", outcome: "Atrae citas listas para agendar" },
        { tag: "Educación", what: "Cuidado capilar en casa en 3 pasos simples", why: "Genera autoridad sin vender directo", outcome: "Alcance orgánico y confianza" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Transformación de color en 15 segundos.", frequency: "Cada 2 semanas", ideas: ["Antes y después de un corte con movimiento natural", "Transformación de color y balayage en 15 segundos", "Recuperación de hidratación profunda en cabello seco", "Cambio de look con luz natural sin filtro"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "3 cuidados del cabello después de teñirlo.", frequency: "Cada 2 semanas", ideas: ["3 cuidados del cabello después de teñirlo", "Cómo lavar tu cabello sin maltratar puntas", "Errores comunes al usar plancha o secadora", "Rutina semanal según tu tipo de fibra capilar"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Así preparamos tu diagnóstico capilar.", frequency: "Cada 2 semanas", ideas: ["Detrás de cámaras abriendo el salón", "Así preparamos el color exacto para tu tono de piel", "Cómo esterilizamos y preparamos cada estación", "Un día atendiendo cambios de look reales"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Opinión real de clienta feliz con su cabello.", frequency: "Cada 2 semanas", ideas: ["Reacción frente al espejo al ver su nuevo corte", "Por qué nuestras clientas vuelven cada mes", "Historia real: de cabello dañado a brillo espejo", "Pregunta rápida a clienta después del servicio"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Cupos limitados esta semana para hidratación.", frequency: "Al final del mes", ideas: ["Combo corte + hidratación esta semana", "Cupos disponibles para viernes y sábado", "Beneficio especial por reservar con anticipación", "Últimos espacios de la agenda del mes"] }
      ],
      hooks: ["¿Tu cabello pierde brillo rápido? Mira esto", "Así transformamos este look en el salón", "3 errores que resecan tus puntas sin darte cuenta"],
      scripts: [
        ["Escena 1 (0–3 s): Toma inicial del cabello antes del servicio bajo luz natural", "Escena 2 (3–10 s): Proceso de aplicación y cepillado en estación", "Escena 3 (10–15 s): Movimiento final y llamado a agendar por WhatsApp"],
        ["Escena 1 (0–3 s): Primer plano haciendo una pregunta directa de cuidado capilar", "Escena 2 (3–9 s): Demostración práctica con 2 consejos simples", "Escena 3 (9–15 s): Invitación cercana a reservar valoración"]
      ],
      hashtags: ["#SalonDeBelleza", "#CabelloSano", "#Balayage", "#ColorCapilar"]
    },
    barberia: {
      key: "barberia",
      label: "Barbería",
      servicesText: "Fade degradado, corte clásico, perfilado de barba y ritual de toalla caliente",
      audienceText: "Hombres jóvenes y profesionales que cuidan su imagen y buscan precisión cada 15 días",
      servicesCatalog: [
        { name: "Corte Fade + Perfilado de barba", price: "$15" },
        { name: "Corte clásico con tijera", price: "$10" },
        { name: "Ritual toalla caliente + barba", price: "$12" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra un cambio con Fade limpio y barba!",
        desc: "Los videos cortos de transición antes → después frente al espejo generan reservas rápidas entre hombres.",
        img: "assets/barber.jpg",
        title: "Transformación Fade + perfilado de barba",
        format: "Reel",
        line: "Antes y después",
        objective: "Mostrar resultados reales"
      },
      recommendations: [
        { tag: "Transformaciones", what: "Degradado Fade paso a paso con transición al beat", why: "Demuestra pulso y limpieza de navaja", outcome: "Atrae clientes nuevos a tu silla" },
        { tag: "Cuidado masculino", what: "3 pasos para mantener la barba suave sin picazón", why: "Educa al cliente y vende tu servicio", outcome: "Más citas recurrentes cada 15 días" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Cambio completo de fade y barba en 15 segundos.", frequency: "Cada 2 semanas", ideas: ["Transformación mid-fade + perfilado con navaja", "Corte clásico adaptado al tipo de rostro", "Cambio total de imagen antes de una entrevista", "Detalle limpio en nuca y patillas con luz natural"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "Cómo peinar tu textura sin apelmazar el cabello.", frequency: "Cada 2 semanas", ideas: ["3 errores al rebajar tu barba en casa", "Cera vs pomada mate: cuál te conviene según tu pelo", "Cómo evitar irritación después del afeitado", "Cada cuántos días retocar un fade limpio"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Ritual de toalla caliente e higiene de navajas.", frequency: "Cada 2 semanas", ideas: ["Sonido ASMR de máquina, tijera y toalla caliente", "Desinfección de cuchillas antes de cada cliente", "El ambiente de nuestra barbería un viernes", "Cómo asesoramos tu corte según tu remolino"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Reacción real del cliente frente al espejo.", frequency: "Cada 2 semanas", ideas: ["La cara del cliente al ver el cambio en el espejo", "Por qué nos eligen cada 2 semanas", "Cliente fiel desde hace más de un año", "Resultado real sin filtros ni edición"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Combo Corte + Barba entre semana.", frequency: "Al final del mes", ideas: ["Promo Corte + Barba martes y miércoles", "Turnos disponibles para hoy por la tarde", "Paquete padre e hijo de fin de semana", "Agenda tu silla para lucir impecable"] }
      ],
      hooks: ["¿Tu fade pierde forma a los 4 días? Mira esto", "De corte crecido a degradado limpio en 15 s", "No cometas este error al perfilar tu barba"],
      scripts: [
        ["Escena 1 (0–3 s): Toma inicial del cabello y barba crecida en la silla", "Escena 2 (3–10 s): Detalle del degradado con máquina, navaja y toalla caliente", "Escena 3 (10–15 s): Giro al espejo mostrando el fade pulido + llamado a la acción"],
        ["Escena 1 (0–3 s): Barbero frente a cámara dando tip directo de cuidado masculino", "Escena 2 (3–9 s): Demostración rápida aplicando pomada o aceite de barba", "Escena 3 (9–15 s): Invitación directa a reservar turno por WhatsApp"]
      ],
      hashtags: ["#Barberia", "#FadeLimpio", "#BarbaPerfecta", "#CorteMasculino"]
    },
    unas: {
      key: "unas",
      label: "Uñas acrílicas",
      servicesText: "Uñas acrílicas, soft gel, semipermanente, nivelación y nail art personalizado",
      audienceText: "Mujeres que buscan diseños elegantes, buena adhesión y durabilidad de 21 días",
      servicesCatalog: [
        { name: "Set Uñas Acrílicas / Soft Gel", price: "$28" },
        { name: "Esmaltado semipermanente + spa", price: "$16" },
        { name: "Retoque y nivelación", price: "$18" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra diseños reales y durabilidad!",
        desc: "Las clientas comparan acabado de cutícula antes de agendar: un antes y después en macro acelera consultas.",
        img: "assets/nails.jpg",
        title: "Transformación de uñas antes y después",
        format: "Reel",
        line: "Antes y después",
        objective: "Mostrar resultados reales"
      },
      recommendations: [
        { tag: "Transformaciones", what: "Antes y después en macro de acrílicas / soft gel", why: "Elimina dudas de acabado y cutícula", outcome: "Más consultas por WhatsApp" },
        { tag: "Educación", what: "3 cuidados para que duren 21 días intactas", why: "Posiciona tu criterio profesional", outcome: "Guardados y clientas fieles" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Set almendra paso a paso con acabado limpio.", frequency: "Cada 2 semanas", ideas: ["Antes (después de 25 días) → después con set nuevo", "Transformación de uña mordida con acrílico", "¿Cuál set elegirías? 3 diseños tendencia en mano", "Plano macro mostrando sellado perfecto de cutícula"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "3 hábitos para que tus uñas duren más de 3 semanas.", frequency: "Cada 2 semanas", ideas: ["Por qué NO debes arrancarte el semipermanente", "Cómo hidratar tu cutícula en 30 segundos al día", "Guía de largos ideales según tu trabajo diario", "Cada cuánto hacer tu retoque para cuidar tu uña natural"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Esterilización de herramientas y pinceles.", frequency: "Cada 2 semanas", ideas: ["Así desinfectamos cada fresa y herramienta", "El proceso relajante del limado y brillo final", "Preparando la mesa para la primera cita del día", "Mezclando tonos pastel personalizados"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Mira cómo regresaron sus uñas intactas a los 22 días.", frequency: "Cada 2 semanas", ideas: ["Retorno intacto a los 21 días sin levantamientos", "Mensaje real de clienta estrenando su set", "Clienta eligiendo tono en el muestrario", "Resultado final bajo luz natural"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Cupos libres para manicure esta semana.", frequency: "Al final del mes", ideas: ["Agenda abierta para sets de temporada", "Combo manicure + pedicure relajante", "Espacios disponibles para mañana", "Reserva tu diseño favorito por WhatsApp"] }
      ],
      hooks: ["¿Se te levantan las uñas antes de los 15 días?", "Mira este set después de 24 días intacto", "3 tonos que combinan con todo este mes"],
      scripts: [
        ["Escena 1 (0–3 s): Plano macro de las uñas naturales o retoque inicial", "Escena 2 (3–10 s): Preparación de cutícula, aplicación y detalle del brillo", "Escena 3 (10–15 s): Mano terminada bajo luz natural + llamado a agendar cita"],
        ["Escena 1 (0–3 s): Pregunta directa mostrando un error común al usar uñas acrílicas", "Escena 2 (3–9 s): Explicación breve de cómo cuidarlas en casa", "Escena 3 (9–15 s): Invitación a consultar diseños y cupos por WhatsApp"]
      ],
      hashtags: ["#UnasAcrilicas", "#NailArt", "#ManicurePro", "#SoftGel"]
    },
    pestanas: {
      key: "pestanas",
      label: "Pestañas y cejas",
      servicesText: "Lifting de pestañas, extensiones pelo a pelo, diseño y laminado de cejas",
      audienceText: "Mujeres que quieren despertar listas con una mirada natural y expresiva",
      servicesCatalog: [
        { name: "Extensiones pelo a pelo efecto natural", price: "$35" },
        { name: "Lifting + tinte de pestañas", price: "$25" },
        { name: "Diseño y laminado de cejas", price: "$20" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra el efecto natural paso a paso!",
        desc: "Un video corto de lifting o extensiones genera alta confianza en clientas que reservan por primera vez.",
        img: "assets/lashes.jpg",
        title: "Resultado real de lifting de pestañas",
        format: "Reel",
        line: "Antes y después",
        objective: "Generar confianza"
      },
      recommendations: [
        { tag: "Transformaciones", what: "Antes y después de mirada con efecto rímel natural", why: "Muestra simetría y suavidad sin exagerar", outcome: "Genera confianza en primerizas" },
        { tag: "Educación", what: "3 cosas que arruinan tu lifting en las primeras 24 h", why: "Evita errores post-cita y educa", outcome: "Más guardados y retención" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Mirada renovada con efecto rímel sin pesadez.", frequency: "Cada 2 semanas", ideas: ["Antes y después de lifting con queratina", "Efecto rímel vs volumen tecnológico: cuál elegir", "Diseño de cejas según la forma de tu rostro", "Apertura de ojo al terminar la sesión"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "Cómo lavar tus extensiones sin que se caigan.", frequency: "Cada 2 semanas", ideas: ["3 cosas que debes evitar las primeras 24 horas", "Cómo usar lash shampoo paso a paso", "Por qué NO debes rizar tus extensiones", "Cuándo hacer tu retoque de pestañas"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Mapeo personalizado según tu ojo.", frequency: "Cada 2 semanas", ideas: ["Cómo diseñamos el mapping antes de empezar", "Ambiente tranquilo y camilla cómoda en el estudio", "Desinfección de pinzas entre cada cita", "Cepillado final ASMR de pestañas"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Clienta feliz ahorrando 20 minutos cada mañana.", frequency: "Cada 2 semanas", ideas: ["Reacción al abrir los ojos y verse al espejo", "Audio real de clienta después de 3 semanas", "Cómo luce el laminado de cejas al despertar", "Testimonio de primera experiencia sin ardor"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Combo Cejas + Lifting esta semana.", frequency: "Al final del mes", ideas: ["Combo mirada perfecta (cejas + lifting)", "Últimos cupos disponibles de la semana", "Precio especial en tu primer retoque", "Reserva tu hora por WhatsApp"] }
      ],
      hooks: ["3 cosas que arruinan tu lifting en las primeras 24 h", "¿Efecto natural o volumen? Mira la diferencia", "Ahorra 20 minutos cada mañana con esta mirada"],
      scripts: [
        ["Escena 1 (0–3 s): Toma cercana del ojo antes de iniciar el diseño", "Escena 2 (3–10 s): Proceso cuidadoso de mapeo, cepillado y detalle", "Escena 3 (10–15 s): Resultado abriendo los ojos + llamado a reservar"],
        ["Escena 1 (0–3 s): Tip directo cepillando unas pestañas frente a cámara", "Escena 2 (3–9 s): 2 reglas de cuidado diario en casa", "Escena 3 (9–15 s): Invitación a agendar valoración por WhatsApp"]
      ],
      hashtags: ["#Pestanas", "#LiftingDePestanas", "#LaminadoDeCejas", "#MiradaNatural"]
    },
    skincare: {
      key: "skincare",
      label: "Skincare y faciales",
      servicesText: "Limpieza facial profunda, hidratación glow, peeling suave y dermaplaning",
      audienceText: "Personas que buscan una piel luminosa, limpia y sin irritaciones",
      servicesCatalog: [
        { name: "Limpieza facial profunda + alta frecuencia", price: "$32" },
        { name: "Facial Hidratación Glow", price: "$40" },
        { name: "Evaluación de piel + rutina", price: "$18" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Comparte 3 cuidados que prolongan el glow!",
        desc: "Los carruseles educativos logran más guardados y te posicionan como especialista de piel.",
        img: "assets/skincare.jpg",
        title: "3 pasos para cuidar tu piel en casa",
        format: "Carrusel",
        line: "Cuidado en casa",
        objective: "Educar y posicionar"
      },
      recommendations: [
        { tag: "Educación", what: "Rutina de 3 pasos esenciales según tu tipo de piel", why: "Resuelve confusiones sobre activos", outcome: "Más guardados y consultas" },
        { tag: "Resultados", what: "Piel antes y después de una limpieza profunda sin rojez", why: "Da seguridad sobre tu técnica", outcome: "Reservas de primer facial" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Brillo saludable al terminar una limpieza facial.", frequency: "Cada 2 semanas", ideas: ["Piel luminosa después de limpieza profunda", "Textura de poros antes y después de hidratación", "Resultado real sin filtros de piel glow", "Cómo cambia tu maquillaje tras un facial"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "3 pasos mínimos para cuidar tu rostro cada mañana.", frequency: "Cada 2 semanas", ideas: ["Orden correcto: limpiador, sérum y protector solar", "Mitos sobre piel grasa y la hidratación", "Por qué no debes mezclar demasiados ácidos", "Cada cuánto hacerte limpieza profunda en cabina"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Texturas y mascarilla calmante en cabina.", frequency: "Cada 2 semanas", ideas: ["ASMR aplicando mascarilla hidroplástica", "Diagnóstico de piel con lámpara en cabina", "Preparando la camilla para una sesión relajante", "Qué incluye nuestra limpieza profunda paso a paso"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Opinión de paciente sintiendo la piel fresca.", frequency: "Cada 2 semanas", ideas: ["Cómo sintió su piel al salir de cabina", "Progreso real de rutina constante en 30 días", "Reseña de primera limpieza sin dolor", "Por qué recomienda nuestra cabina"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Agenda de limpiezas faciales abierta.", frequency: "Al final del mes", ideas: ["Pack limpieza + hidratación de temporada", "Cupos de cabina disponibles esta semana", "Diagnóstico incluido al reservar tu facial", "Separa tu sesión por WhatsApp"] }
      ],
      hooks: ["El orden correcto de tu rutina de día en 15 s", "¿Piel tirante después de lavarla? Cambia esto", "Mira este brillo natural tras un facial calmante"],
      scripts: [
        ["Escena 1 (0–3 s): Plano detalle de textura del rostro o suero calmante", "Escena 2 (3–10 s): Aplicación en cabina con vapor suave o mascarilla", "Escena 3 (10–15 s): Piel hidratada bajo luz natural + llamado a la acción"],
        ["Escena 1 (0–3 s): Pregunta directa sobre un error de skincare diario", "Escena 2 (3–9 s): Solución en 3 pasos fáciles de aplicar", "Escena 3 (9–15 s): Invitación a agendar evaluación de piel"]
      ],
      hashtags: ["#Skincare", "#LimpiezaFacial", "#PielGlow", "#CuidadoFacial"]
    },
    maquillaje: {
      key: "maquillaje",
      label: "Maquillaje",
      servicesText: "Maquillaje social, novias, piel blindada, asesoría y automaquillaje",
      audienceText: "Mujeres con eventos, graduaciones o bodas que buscan duración y acabado natural",
      servicesCatalog: [
        { name: "Maquillaje social + pestañas", price: "$45" },
        { name: "Prueba + Maquillaje de novia", price: "$110" },
        { name: "Clase de automaquillaje 1 a 1", price: "$55" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra piel luminosa y larga duración!",
        desc: "Las clientas con eventos buscan maquillaje que resista calor y fotos sin verse pesado.",
        img: "assets/makeup.jpg",
        title: "Piel blindada y luminosa paso a paso",
        format: "Reel",
        line: "Antes y después",
        objective: "Mostrar resultados reales"
      },
      recommendations: [
        { tag: "Transformaciones", what: "Transición glam para evento sin filtro", why: "Demuestra técnica en piel real", outcome: "Reservas para fines de semana" },
        { tag: "Educación", what: "Cómo preparar tu piel antes de maquillarte", why: "Evita que la base se cuartee", outcome: "Autoridad y clases de automaquillaje" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "Maquillaje social elegante de larga duración.", frequency: "Cada 2 semanas", ideas: ["Transición natural → glam para invitada de boda", "Piel blindada prueba de agua y calor", "Delineado suave que levanta la mirada", "Acabado real frente a cámara sin filtro"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "3 pasos antes de la base para evitar grietas.", frequency: "Cada 2 semanas", ideas: ["Cómo preparar el rostro antes del maquillaje", "Errores comunes al sellar el corrector", "Qué brochas necesitas realmente en tu cosmetiquera", "Cómo elegir el tono de rubor que ilumina"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Higiene total en brochas y maletín pro.", frequency: "Cada 2 semanas", ideas: ["Desinfección de brochas entre cada clienta", "Preparando el maletín para una novia", "Escogiendo labiales según el vestido del evento", "Un sábado maquillando desde temprano"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Foto de clienta tras 10 horas de fiesta intacta.", frequency: "Cada 2 semanas", ideas: ["Cómo lucía el maquillaje después de 10 horas", "Reacción de novia al verse lista", "Mensaje de clienta agradeciendo la duración", "Opinión sobre clase de automaquillaje"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Fechas abiertas para eventos y graduaciones.", frequency: "Al final del mes", ideas: ["Agenda abierta para eventos del próximo mes", "Paquetes especiales para graduaciones", "Cupos de fin de semana disponibles", "Reserva tu fecha por WhatsApp"] }
      ],
      hooks: ["¿Tu base se cuartea a las 2 horas? Mira esto", "Así preparamos una piel blindada para evento", "Transformación glam sin perder naturalidad"],
      scripts: [
        ["Escena 1 (0–3 s): Piel preparada antes del maquillaje con gancho en pantalla", "Escena 2 (3–10 s): Aplicación de base ligera, ojos y toque de iluminador", "Escena 3 (10–15 s): Transición al look terminado + CTA fechas disponibles"],
        ["Escena 1 (0–3 s): Brocha o producto en mano resolviendo duda rápida", "Escena 2 (3–9 s): Truco práctico aplicable en casa", "Escena 3 (9–15 s): Invitación a agendar maquillaje o clase personalizada"]
      ],
      hashtags: ["#MaquillajeProfesional", "#PielBlindada", "#MaquillajeEventos", "#BeautyMakeup"]
    },
    spa: {
      key: "spa",
      label: "Spa",
      servicesText: "Masajes relajantes, rituales corporales, aromaterapia y circuito bienestar",
      audienceText: "Personas que buscan desconectarse del estrés, aliviar tensión y regalar bienestar",
      servicesCatalog: [
        { name: "Masaje relajante + aromaterapia 60 min", price: "$40" },
        { name: "Ritual Spa en pareja o amigas", price: "$75" },
        { name: "Exfoliación e hidratación corporal", price: "$38" }
      ],
      opportunity: {
        tag: "Una oportunidad para esta semana",
        headline: "¡Muestra la experiencia sensorial del spa!",
        desc: "Videos calmos con iluminación cálida y aceites transmiten paz e impulsan tarjetas de regalo y citas.",
        img: "assets/spa.jpg",
        title: "Recorrido sensorial por tu sesión de spa",
        format: "Reel",
        line: "Detrás de cámaras",
        objective: "Generar confianza"
      },
      recommendations: [
        { tag: "Experiencia", what: "Video ASMR preparando la cabina con aceites y toallas", why: "Hace sentir la calma antes de ir", outcome: "Reservas de descanso y regalos" },
        { tag: "Bienestar", what: "Señales de que tu espalda pide un masaje descontracturante", why: "Conecta con dolores cotidianos reales", outcome: "Consultas inmediatas por WhatsApp" }
      ],
      lines: [
        { id: "l1", title: "Antes y después", active: true, pilar: "Confianza", formats: ["Reel", "Foto"], example: "De estrés acumulado a calma total en 60 minutos.", frequency: "Cada 2 semanas", ideas: ["Antes y después de tensión cervical y postura", "Luminosidad tras exfoliación corporal", "El ritual completo de pies a cabeza", "Qué incluye una tarde de desconexión"] },
        { id: "l2", title: "Cuidado en casa", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: "3 estiramientos breves tras jornada en computadora.", frequency: "Cada 2 semanas", ideas: ["3 señales de que necesitas un masaje ya", "Beneficios de la aromaterapia antes de dormir", "Diferencia entre masaje relajante y descontracturante", "Cómo prolongar el descanso después de tu sesión"] },
        { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Entretenimiento", formats: ["Reel", "Historia"], example: "Preparando velas, música y aceites esenciales.", frequency: "Cada 2 semanas", ideas: ["ASMR sirviendo aceites tibios y té herbal", "Cómo preparamos la cabina para tu llegada", "Conoce al equipo terapéutico de nuestro spa", "Un vistazo al ambiente tranquilo del lugar"] },
        { id: "l4", title: "Testimonios", active: true, pilar: "Confianza", formats: ["Historia", "Foto"], example: "Reseña real después de un ritual en pareja.", frequency: "Cada 2 semanas", ideas: ["Qué dicen quienes reciben una gift card", "Opinión tras primera sesión descontracturante", "Por qué las amigas eligen venir juntas", "Testimonio breve saliendo renovada"] },
        { id: "l5", title: "Promociones", active: false, pilar: "Comercial", formats: ["Historia", "Foto"], example: "Gift cards y rituales de descanso disponibles.", frequency: "Al final del mes", ideas: ["Tarjetas de regalo listas para sorprender", "Espacios disponibles esta semana", "Ritual especial de fin de semana", "Reserva tu hora de descanso por WhatsApp"] }
      ],
      hooks: ["3 señales de que tu cuerpo pide desconexión", "Tómate 15 segundos para respirar viendo esto", "El regalo perfecto para alguien que no descansa"],
      scripts: [
        ["Escena 1 (0–3 s): Toma cálida preparando velas y aceites en cabina", "Escena 2 (3–10 s): Secuencia relajante del ritual terapéutico", "Escena 3 (10–15 s): Infusión final e invitación a reservar por WhatsApp"],
        ["Escena 1 (0–3 s): Pregunta directa sobre tensión en cuello o espalda", "Escena 2 (3–9 s): Recomendación breve de bienestar", "Escena 3 (9–15 s): Llamado calmo a consultar horarios disponibles"]
      ],
      hashtags: ["#SpaBienestar", "#MasajeRelajante", "#Aromaterapia", "#TiempoParaTi"]
    }
  };

  function getNicheProfile(bizType, bizObj = null) {
    const t = (bizType || "").toLowerCase();
    if (t.includes("barber")) return NICHE_PROFILES.barberia;
    if (t.includes("uña") || t.includes("manic")) return NICHE_PROFILES.unas;
    if (t.includes("pestaña") || t.includes("ceja") || t.includes("lash")) return NICHE_PROFILES.pestanas;
    if (t.includes("skin") || t.includes("facial")) return NICHE_PROFILES.skincare;
    if (t.includes("maquill")) return NICHE_PROFILES.maquillaje;
    if (t.includes("spa")) return NICHE_PROFILES.spa;
    if (t.includes("salon") || t.includes("salón")) return NICHE_PROFILES.salon;
    if (t.includes("otro") || (bizObj && bizObj.customType)) {
      const customLabel = (bizObj?.customType || "Emprendimiento").trim();
      const svcs = (bizObj?.services || "Productos y atención personalizada").trim();
      const ch = (bizObj?.bookingChannel || "WhatsApp").trim();
      const firstSvc = svcs.split(",")[0]?.trim() || "tu servicio estrella";
      return {
        key: "otro",
        label: customLabel,
        servicesText: svcs,
        audienceText: `Personas interesadas en ${customLabel.toLowerCase()}`,
        opportunity: {
          tag: "Una oportunidad para esta semana",
          headline: `¡Muestra cómo trabajas ${firstSvc}!`,
          desc: `Los videos cortos mostrando el proceso real y el resultado final generan consultas rápidas por ${ch}.`,
          img: "assets/salon.jpg",
          title: `Proceso real: ${firstSvc}`,
          format: "Reel",
          line: "Antes y después",
          objective: "Mostrar resultados reales"
        },
        recommendations: [
          { tag: "Resultados", what: `Muestra un antes y después o resultado real de ${firstSvc}`, why: `Genera confianza inmediata en ${customLabel.toLowerCase()}` },
          { tag: "Valor", what: `Comparte 3 consejos clave sobre ${firstSvc}`, why: "Educa a tus clientes antes de vender" }
        ],
        servicesCatalog: [
          { name: firstSvc, price: "$25" },
          { name: "Servicio / paquete completo", price: "$45" },
          { name: "Asesoría personalizada", price: "$15" }
        ],
        lines: [
          { id: "l1", title: "Resultados reales", active: true, pilar: "Prueba social", formats: ["Reel", "Foto"], example: `Resultado real de ${firstSvc}.`, frequency: "Cada semana", ideas: [`Antes y después: ${firstSvc}`, `Detalle del acabado en ${customLabel.toLowerCase()}`] },
          { id: "l2", title: "Consejos y guías", active: true, pilar: "Educativo", formats: ["Carrusel", "Reel"], example: `3 errores comunes al elegir ${firstSvc}.`, frequency: "Cada semana", ideas: [`Cómo aprovechar mejor ${firstSvc}`, `Preguntas frecuentes sobre ${customLabel.toLowerCase()}`] },
          { id: "l3", title: "Detrás de cámaras", active: true, pilar: "Prueba social", formats: ["Historia", "Reel"], example: `Un día preparando pedidos o citas en ${bizObj?.name || customLabel}.`, frequency: "Cada 2 semanas", ideas: [`Así preparamos tu atención`, `Presentación del equipo`] },
          { id: "l4", title: "Testimonios", active: true, pilar: "Prueba social", formats: ["Historia", "Foto"], example: `Opinión real de un cliente satisfecho.`, frequency: "Cada 2 semanas", ideas: [`Reseña de cliente feliz`] },
          { id: "l5", title: "Promociones y cupos", active: true, pilar: "Comercial", formats: ["Historia", "Foto"], example: `Cupos o promo de la semana por ${ch}.`, frequency: "Quincenal", ideas: [`Reserva hoy por ${ch}`] }
        ],
        hooks: [
          `Lo que debes saber antes de contratar ${firstSvc}`,
          `Mira cómo transformamos ${firstSvc} paso a paso`,
          `3 motivos por los que nuestros clientes eligen ${bizObj?.name || customLabel}`
        ],
        scripts: [
          [
            `Escena 1 (0–3 s): Toma directa mostrando el reto inicial de ${firstSvc}`,
            `Escena 2 (3–12 s): Proceso rápido explicando cómo lo resuelves en ${bizObj?.name || customLabel}`,
            `Escena 3 (12–18 s): Resultado final e invitación a escribir por ${ch}`
          ]
        ],
        hashtags: [`#${customLabel.replace(/[^a-zA-Z0-9áéíóúñ]/g, "") || "Emprendimiento"}`, "#AntesYDespues", "#Emprendedores", "#Calidad"]
      };
    }
    return NICHE_PROFILES.salon;
  }

  function computeStrategyMix(biz) {
    const typeLow = (biz?.type || "").toLowerCase();
    const goal = (biz?.monthlyGoal || "").toLowerCase();
    const tier = (biz?.priceTier || "Medio").toLowerCase();

    let edu = 35;
    let soc = 35;
    let ven = 30;
    let eduDesc = "Consejos breves y educativos antes de vender.";
    let proofDesc = "Resultados reales que generan confianza.";
    let salesDesc = "Cupos y promociones con llamado a WhatsApp.";

    if (typeLow.includes("uña") || typeLow.includes("nail")) {
      edu = 20; soc = 50; ven = 30;
      eduDesc = "Cuidado de cutícula, duración del soft gel y tips.";
      proofDesc = "Diseños terminados en mano y transformaciones.";
      salesDesc = "Cupos disponibles de la semana por WhatsApp.";
    } else if (typeLow.includes("barber")) {
      edu = 25; soc = 40; ven = 35;
      eduDesc = "Mantenimiento de barba, fade y productos de peinado.";
      proofDesc = "Cortes antes y después con luz real del local.";
      salesDesc = "Horarios libres de viernes y fin de semana.";
    } else if (typeLow.includes("pestaña") || typeLow.includes("ceja")) {
      edu = 30; soc = 45; ven = 25;
      eduDesc = "Cuidados post-lifting, laminado y mitos comunes.";
      proofDesc = "Primeros planos de mirada natural antes/después.";
      salesDesc = "Reservas de retoque y combos de cejas + pestañas.";
    } else if (typeLow.includes("skincare") || typeLow.includes("facial")) {
      edu = 45; soc = 35; ven = 20;
      eduDesc = "Rutinas diarias, protector solar y activos según piel.";
      proofDesc = "Cambios progresivos tras limpiezas e hidratación.";
      salesDesc = "Diagnóstico facial y paquetes de sesiones.";
    } else if (typeLow.includes("maquillaje")) {
      edu = 30; soc = 40; ven = 30;
      eduDesc = "Preparación de piel y tips de larga duración.";
      proofDesc = "Looks sociales, novias y clientas felices.";
      salesDesc = "Agenda abierta para eventos y graduaciones.";
    } else if (typeLow.includes("spa")) {
      edu = 40; soc = 25; ven = 35;
      eduDesc = "Beneficios del drenaje, relajación y autocuidado.";
      proofDesc = "Experiencia en cabina, ambiente y testimonios.";
      salesDesc = "Paquetes relajantes, dúos y gift cards.";
    } else if (typeLow.includes("salón") || typeLow.includes("salon")) {
      edu = 35; soc = 40; ven = 25;
      eduDesc = "Cuidado del color, hidratación y protección térmica.";
      proofDesc = "Balayage, keratina y brillo real en video.";
      salesDesc = "Promos de temporada y valoraciones por WhatsApp.";
    }

    if (goal.includes("stock") || goal.includes("producto") || goal.includes("promocion")) {
      ven = Math.min(50, ven + 5);
      soc = Math.max(20, soc - 5);
    } else if (goal.includes("confianza") || goal.includes("marca") || tier === "premium") {
      soc = Math.min(55, soc + 5);
      ven = Math.max(15, ven - 5);
    } else if (tier === "low-cost") {
      ven = Math.min(50, ven + 5);
      edu = Math.max(15, edu - 5);
    }

    return {
      education: edu,
      socialProof: soc,
      sales: 100 - edu - soc,
      eduDesc,
      proofDesc,
      salesDesc,
      label: `${edu}% Educación · ${soc}% Prueba social · ${100 - edu - soc}% Venta`
    };
  }

  const ECUADOR_SEASONAL_EVENTS = [
    { id: "ec-ene", month: 1, name: "Año Nuevo y Renovación", dates: "Enero", badge: "Temporada Ecuador", format: "Reel", network: "Instagram", img: "assets/salon-keratin.jpg", angle: "Rituales de recuperación, cambios de look de inicio de año y paquetes mensuales", hook: "Empieza el año renovando tu imagen en {BIZ}", hashtags: "#AñoNuevoEcuador #RenuevaTuLook #BellezaEcuador" },
    { id: "ec-carnaval", month: 2, name: "Carnaval y San Valentín", dates: "Febrero", badge: "Feriado Carnaval · EC", format: "Reel", network: "TikTok", img: "assets/seasonal-carnival.jpg", angle: "Looks resistentes al sol, piscina y playa, protección capilar/SPF y promos 2x1 de pareja o amigas", hook: "Prepárate para el feriado de Carnaval sin dañar tu {SVC}", hashtags: "#CarnavalEcuador #SanValentinEcuador #FeriadoEcuador" },
    { id: "ec-mujer", month: 3, name: "Día de la Mujer (8M) y Clases Costa", dates: "Marzo", badge: "8M · Ecuador", format: "Carrusel", network: "Instagram", img: "assets/nails-softgel.jpg", angle: "Combos de autocuidado por el Día de la Mujer y looks rápidos antes de volver a clases/oficina", hook: "Regálate un momento para ti este 8M en {BIZ}", hashtags: "#DiaDeLaMujerEcuador #AutocuidadoEC #8MEcuador" },
    { id: "ec-abril", month: 4, name: "Semana Santa y Feriado de Abril", dates: "Abril", badge: "Feriado Ecuador", format: "Historia", network: "Instagram", img: "assets/spa-massage.jpg", angle: "Descanso, mantenimiento rápido de larga duración antes de viajar en el feriado", hook: "Agenda tu cita antes del feriado y luce impecable", hashtags: "#FeriadoEcuador #SemanaSantaEC #CitasDisponibles" },
    { id: "ec-madres", month: 5, name: "Día de las Madres (Ecuador)", dates: "Mayo", badge: "Pico Comercial · EC", format: "Reel", network: "Instagram", img: "assets/seasonal-promo.jpg", angle: "Gift cards, combos Mamá e Hija y cupos limitados para el segundo domingo de mayo", hook: "El regalo que toda mamá disfruta de verdad está en {BIZ}", hashtags: "#DiaDeLasMadresEcuador #RegaloParaMamaEC #GiftCardEC" },
    { id: "ec-grad-padre", month: 6, name: "Día del Padre y Graduaciones Sierra", dates: "Junio", badge: "Temporada Eventos · EC", format: "Reel", network: "TikTok", img: "assets/makeup-bridal.jpg", angle: "Agenda de graduaciones en la Sierra y paquetes de regalo / fade & barba para papá", hook: "Agenda abierta para graduaciones y Día del Padre en {BIZ}", hashtags: "#GraduacionesEcuador #DiaDelPadreEC #EventosEcuador" },
    { id: "ec-julio", month: 7, name: "Fiestas de Guayaquil (25 Jul)", dates: "Julio", badge: "Fiestas Julianas · EC", format: "Reel", network: "Instagram", img: "assets/salon-balayage.jpg", angle: "Looks elegantes para eventos julianos, cenas y paseos de temporada", hook: "Luce espectacular en las Fiestas Julianas con {BIZ}", hashtags: "#FiestasDeGuayaquil #GuayaquilBelleza #JulioEC" },
    { id: "ec-agosto", month: 8, name: "10 de Agosto y Regreso a Clases Sierra", dates: "Agosto", badge: "Feriado 10 Ago · EC", format: "Carrusel", network: "Instagram", img: "assets/skincare-facial.jpg", angle: "Feriado del Primer Grito y rutinas prácticas de cuidado diario para regreso a clases", hook: "Rutina de 10 minutos para verte impecable todo agosto", hashtags: "#10DeAgostoEC #RegresoAClasesEC #BellezaPractica" },
    { id: "ec-grad-costa", month: 9, name: "Amor, Amistad y Graduaciones", dates: "Septiembre", badge: "Temporada Social · EC", format: "Reel", network: "Instagram", img: "assets/lashes-brows.jpg", angle: "Promos entre amigas y preparación para ceremonias, fotos y eventos sociales", hook: "Ven con tu mejor amiga y aprovechen el dúo de septiembre", hashtags: "#AmoryAmistadEC #GraduacionesEC #BellezaEcuador" },
    { id: "ec-oct", month: 10, name: "9 de Octubre y Halloween", dates: "Octubre", badge: "Fiestas Oct & Halloween", format: "Reel", network: "TikTok", img: "assets/makeup-brush.jpg", angle: "Fiestas de Independencia de Guayaquil y diseños creativos / glam temático de Halloween", hook: "Tendencias creativas de octubre en {BIZ} (solo cupos limitados)", hashtags: "#OctubreEnEcuador #HalloweenEcuador #NailArtEC" },
    { id: "ec-nov", month: 11, name: "Cuenca, Difuntos y Black Friday", dates: "Noviembre", badge: "Black Friday · EC", format: "Carrusel", network: "Instagram", img: "assets/seasonal-promo.jpg", angle: "Feriado de noviembre y preventa exclusiva de Black Friday / Cyber Days con reserva anticipada", hook: "Preventa Black Friday en {BIZ}: separa tu cupo antes que se agote", hashtags: "#BlackFridayEcuador #FeriadoNoviembreEC #PromoEcuador" },
    { id: "ec-navidad", month: 12, name: "Navidad y Fin de Año / Año Viejo", dates: "Diciembre", badge: "Navidad y Fin de Año · EC", format: "Reel", network: "Instagram", img: "assets/seasonal-promo.jpg", angle: "Agenda navideña, cenas de empresa, gift cards de regalo y looks de gala para Fin de Año en Ecuador", hook: "Navidad y Fin de Año con agenda llena: separa tu hora hoy en {BIZ}", hashtags: "#NavidadEcuador #FinDeAñoEcuador #CitasDiciembreEC" }
  ];

  function getMonthNumberFromLabel(label = "") {
    const m = String(label).toLowerCase();
    const names = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const idx = names.findIndex((n) => m.includes(n) || m.includes(n.slice(0, 3)));
    return idx >= 0 ? idx + 1 : (new Date().getMonth() + 1);
  }

  function getEcuadorSeasonalForMonth(monthNum, biz) {
    const m = Number(monthNum || (new Date().getMonth() + 1));
    const bizName = biz?.name || "tu negocio";
    const firstSvc = (biz?.services || "cuidado profesional").split(",")[0].trim();
    const typeLower = (biz?.type || "").toLowerCase();
    const matches = ECUADOR_SEASONAL_EVENTS.filter((ev) => ev.month === m);
    const nextM = m === 12 ? 1 : m + 1;
    const nextEv = ECUADOR_SEASONAL_EVENTS.find((ev) => ev.month === nextM);
    const list = [...matches, ...(nextEv ? [nextEv] : [])];
    return list.map((ev) => {
      let customImg = ev.img;
      if (typeLower.includes("barber") && ev.month !== 12 && ev.month !== 5 && ev.month !== 11) {
        customImg = "assets/barber-fade.jpg";
      } else if (typeLower.includes("otro")) {
        customImg = ev.month === 2 ? "assets/seasonal-carnival.jpg" : ev.month === 12 || ev.month === 5 || ev.month === 11 ? "assets/seasonal-promo.jpg" : "assets/otro-emprendimiento.jpg";
      }
      return {
        ...ev,
        img: customImg,
        hookResolved: ev.hook.replace(/\{BIZ\}/g, bizName).replace(/\{SVC\}/g, firstSvc.toLowerCase()),
        ideaTitle: `${ev.name}: ${firstSvc}`
      };
    });
  }

  function getMarketSocialTrends(biz) {
    const type = (biz?.type || "Salón de belleza").toLowerCase();
    const bizName = biz?.name || "tu negocio";
    const loc = biz?.location || "Ecuador";
    const svcs = (biz?.services || "servicio estrella, asesoría, cuidado en casa").split(",").map((s) => s.trim()).filter(Boolean);
    const s1 = (svcs[0] || "tu servicio estrella").toLowerCase();
    const s2 = (svcs[1] || svcs[0] || "tratamiento").toLowerCase();
    const isBeauty = !type.includes("otro");
    const nicheNoun = type.includes("barber") ? "barbería"
      : type.includes("uña") ? "estudio de uñas"
      : type.includes("pestaña") ? "estudio de mirada"
      : type.includes("skin") ? "cabina facial"
      : type.includes("maquill") ? "maquillaje profesional"
      : type.includes("spa") ? "spa y bienestar"
      : isBeauty ? "salón" : (biz?.customType || "negocio");

    const pool = [
      { tag: "Tendencia TikTok · POV 2026", network: "TikTok", format: "Reel", title: `POV: llegas buscando ${s1} y sales renovada`, action: `Muestra la llegada, 3 segundos de proceso real y la sonrisa final en ${bizName}.` },
      { tag: "Tendencia Instagram · Mito viral", network: "Instagram", format: "Carrusel", title: `El mito #1 sobre ${s1} que te hace gastar doble`, action: "Carrusel de 4 láminas: mito arriba, verdad profesional abajo y llamado a asesoría." },
      { tag: "Tendencia TikTok · ASMR textura", network: "TikTok", format: "Reel", title: `ASMR sin hablar: así preparamos ${s2}`, action: "Planos macro con sonido ambiente real de pinceles/productos y subtítulos grandes." },
      { tag: "Tendencia Historias · Encuesta", network: "Instagram", format: "Historia", title: `¿Equipo A o Equipo B? Elige tu favorito de ${s1}`, action: "Sube 2 resultados reales en pantalla con cajita de votación para generar interacción." },
      { tag: "Tendencia Mercado · Transparencia", network: "Instagram", format: "Foto", title: `Qué incluye realmente tu cita de ${s1} en ${bizName}`, action: "Foto limpia con 4 viñetas de valor incluido, duración y garantía sin filtro." },
      { tag: "Tendencia Reels · Comparativa", network: "Instagram", format: "Reel", title: `En casa vs en ${nicheNoun}: por qué cambia la duración`, action: "Pantalla dividida o transición rápida explicando técnica y productos profesionales." },
      { tag: "Tendencia Redes · Storytime", network: "TikTok", format: "Reel", title: `Rescate real: llegó preocupada y así salvamos su ${s1}`, action: "Cuenta en 15 s el diagnóstico inicial, el cuidado aplicado y el resultado final." },
      { tag: "Tendencia Guardables · Checklist", network: "Instagram", format: "Carrusel", title: `3 errores en las primeras 48 h tras tu ${s1}`, action: "Lista práctica fácil de guardar y compartir para cuidar su inversión en casa." },
      { tag: "Tendencia Historias · Cupos hoy", network: "Instagram", format: "Historia", title: `Cuánto dura tu ${s1} y agenda libre esta semana`, action: "Sticker de enlace directo a WhatsApp mostrando 3 horarios disponibles." },
      { tag: "Tendencia Confianza · Higiene", network: "Instagram", format: "Reel", title: `Detrás de cámaras: así preparamos tu estación en ${loc}`, action: "Muestra limpieza, esterilización y recepción cálida en 12 segundos con audio suave." },
      { tag: "Tendencia Post · Guía por estilo", network: "Facebook", format: "Foto", title: `Cómo saber qué tipo de ${s2} te favorece más`, action: "Imagen comparativa clara ayudando a elegir según estilo diario o evento." },
      { tag: "Tendencia Reels · Luz natural", network: "Instagram", format: "Reel", title: `Resultado de ${s1} bajo luz del día (cero filtros)`, action: "Sal al exterior o ventana con iluminación natural para demostrar acabado real." },
      { tag: "Tendencia TikTok · FAQ WhatsApp", network: "TikTok", format: "Reel", title: `Respondiendo la pregunta #1 que nos hacen antes de venir`, action: "Toma directa respondiendo duda sobre precio, dolor, duración o preparación." },
      { tag: "Tendencia Carrusel · Mantenimiento", network: "Instagram", format: "Carrusel", title: `Cada cuánto volver por tu ${s2} sin dañar nada`, action: "Calendario visual de mantenimiento ideal para fidelizar citas mensuales." },
      { tag: "Tendencia Historias · Detrás del look", network: "Instagram", format: "Historia", title: `Checklist rápido antes de tu cita en ${bizName}`, action: "3 recomendaciones simples (llegar sin prisas, traer referencia, etc.) antes de asistir." },
      { tag: "Tendencia Facebook · Prueba social", network: "Facebook", format: "Foto", title: `Lo que opinan en ${loc} después de probar ${s1}`, action: "Foto del resultado con captura o cita corta real de cliente satisfecho." }
    ];
    if (type.includes("barber")) {
      pool[0] = { tag: "Tendencia Barbería · TikTok", network: "TikTok", format: "Reel", title: "De corte crecido a fade limpio + reacción al espejo", action: "Transición al ritmo del beat de cabello largo a degradado con navaja." };
      pool[3] = { tag: "Tendencia Encuesta · Barbería", network: "Instagram", format: "Historia", title: "¿Mid Fade o Taper Fade? Vota tu estilo para el finde", action: "Sube dos ángulos nítidos en historia con encuesta interactiva." };
    } else if (type.includes("uña")) {
      pool[0] = { tag: "Tendencia Uñas · Macro viral", network: "Instagram", format: "Reel", title: "Sellado de cutícula en macro + brillo espejo 12 s", action: "Zoom limpio con luz de mesa mostrando acabado impecable sin burbujas." };
      pool[3] = { tag: "Tendencia Uñas · Encuesta", network: "Instagram", format: "Historia", title: "¿Almendrada nude o francesa milky? Elige tu set", action: "Encuesta en historias para medir tonos favoritos de la semana." };
    }
    return pool;
  }

  function getTrendAlertsForBusiness(biz) {
    const type = (biz?.type || "Salón de belleza").toLowerCase();
    const seedList = (state && state.adminData && Array.isArray(state.adminData.seedTrends))
      ? state.adminData.seedTrends.filter((t) => t.active !== false)
      : [];
    const socialTrends = getMarketSocialTrends(biz);
    const activeMonth = getMonthNumberFromLabel(getActivePlan?.()?.monthLabel || "");
    const ecSeasonal = getEcuadorSeasonalForMonth(activeMonth, biz);
    const seasonalCard = ecSeasonal[0] ? [{
      tag: `Ecuador · ${ecSeasonal[0].dates}`,
      title: ecSeasonal[0].hookResolved,
      action: ecSeasonal[0].angle,
      network: ecSeasonal[0].network,
      format: ecSeasonal[0].format,
      seasonName: ecSeasonal[0].name
    }] : [];
    if (seedList.length) {
      const matched = seedList.filter((t) => {
        const n = (t.niche || "Todos").toLowerCase();
        if (n === "todos" || n === "general") return true;
        if (type.includes("uña") && n.includes("uña")) return true;
        if (type.includes("barber") && n.includes("barber")) return true;
        if (type.includes("pestaña") && n.includes("pestaña")) return true;
        if (type.includes("skin") && n.includes("skin")) return true;
        if (type.includes("maquill") && n.includes("maquill")) return true;
        if ((type.includes("salón") || type.includes("peluq") || type.includes("belleza")) && (n.includes("salón") || n.includes("estética") || n.includes("belleza"))) return true;
        return false;
      });
      return [...seasonalCard, ...socialTrends.slice(0, 2), ...matched].slice(0, 4);
    }
    return [...seasonalCard, ...socialTrends].slice(0, 4);
  }

  function localHashtagPack(biz) {
    const cleanCity = (biz?.location || "Ecuador").replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "");
    const type = (biz?.type || "Belleza").toLowerCase();
    const base = type.includes("uña") ? ["Uñas", "Manicure", "SoftGel"]
      : type.includes("barber") ? ["Barberia", "Fade", "CorteMasculino"]
      : type.includes("pestaña") || type.includes("ceja") ? ["Pestañas", "LiftingDePestañas", "CejasPerfectas"]
      : type.includes("skin") || type.includes("facial") ? ["Skincare", "LimpiezaFacial", "PielGlow"]
      : type.includes("maquill") ? ["MaquillajePro", "PielBlindada", "MaquillajeEventos"]
      : type.includes("spa") ? ["SpaBienestar", "MasajeRelajante", "Aromaterapia"]
      : type.includes("otro") ? ["EmprendimientoEC", "Calidad", "NegocioLocal"]
      : ["Peluqueria", "CabelloSano", "SalonDeBelleza"];
    const cityTag = cleanCity || "Ecuador";
    return [
      ...base.map((b) => `#${b}${cityTag}`),
      `#${base[0]}Pro`,
      `#Belleza${cityTag}`,
      `#CitasDisponibles`
    ].join(" ");
  }

  function isSalesPost(post) {
    if (!post) return false;
    const ln = (post.line || "").toLowerCase();
    const obj = (post.objective || "").toLowerCase();
    return ln.includes("promocion") || ln.includes("venta") || obj.includes("promo") || obj.includes("oferta") || obj.includes("venta");
  }

  function detectSalesStreak(plan) {
    const sorted = (plan?.posts || []).slice().sort((a, b) => a.day - b.day);
    let streak = [];
    for (const p of sorted) {
      if (isSalesPost(p)) {
        streak.push(p);
        if (streak.length >= 3) return streak;
      } else {
        streak = [];
      }
    }
    return null;
  }

  function formatChipClass(fmt) {
    const f = (fmt || "").toLowerCase();
    if (f.includes("reel") || f.includes("video")) return "reel";
    if (f.includes("carrusel")) return "car";
    if (f.includes("historia")) return "his";
    return "fot";
  }

  function getNicheImagePool(biz) {
    const bizType = (biz?.type || "").toLowerCase();
    const sharedBeauty = [
      "assets/salon.jpg", "assets/salon-balayage.jpg", "assets/salon-keratin.jpg", "assets/salon-products.jpg",
      "assets/nails.jpg", "assets/nails-softgel.jpg", "assets/nails-pedicure.jpg",
      "assets/lashes.jpg", "assets/lashes-brows.jpg",
      "assets/skincare.jpg", "assets/skincare-facial.jpg",
      "assets/makeup.jpg", "assets/makeup-bridal.jpg", "assets/makeup-brush.jpg",
      "assets/spa.jpg", "assets/spa-massage.jpg",
      "assets/seasonal-promo.jpg", "assets/seasonal-carnival.jpg"
    ];
    if (bizType.includes("barber")) {
      return ["assets/barber.jpg", "assets/barber-fade.jpg", "assets/barber-beard.jpg", "assets/seasonal-promo.jpg", "assets/seasonal-carnival.jpg", "assets/skincare-facial.jpg", "assets/spa-massage.jpg", ...sharedBeauty];
    }
    if (bizType.includes("uña") || bizType.includes("manic")) {
      return ["assets/nails.jpg", "assets/nails-softgel.jpg", "assets/nails-pedicure.jpg", "assets/seasonal-promo.jpg", "assets/spa-massage.jpg", "assets/salon-products.jpg", ...sharedBeauty];
    }
    if (bizType.includes("pestaña") || bizType.includes("ceja") || bizType.includes("lash")) {
      return ["assets/lashes.jpg", "assets/lashes-brows.jpg", "assets/makeup-bridal.jpg", "assets/skincare-facial.jpg", "assets/seasonal-promo.jpg", "assets/makeup-brush.jpg", ...sharedBeauty];
    }
    if (bizType.includes("skin") || bizType.includes("facial")) {
      return ["assets/skincare.jpg", "assets/skincare-facial.jpg", "assets/spa-massage.jpg", "assets/salon-products.jpg", "assets/seasonal-promo.jpg", "assets/seasonal-carnival.jpg", ...sharedBeauty];
    }
    if (bizType.includes("maquill")) {
      return ["assets/makeup.jpg", "assets/makeup-bridal.jpg", "assets/makeup-brush.jpg", "assets/lashes-brows.jpg", "assets/seasonal-promo.jpg", "assets/seasonal-carnival.jpg", ...sharedBeauty];
    }
    if (bizType.includes("spa")) {
      return ["assets/spa.jpg", "assets/spa-massage.jpg", "assets/skincare-facial.jpg", "assets/nails-pedicure.jpg", "assets/seasonal-promo.jpg", "assets/salon-products.jpg", ...sharedBeauty];
    }
    if (bizType.includes("otro")) {
      return ["assets/otro-emprendimiento.jpg", "assets/seasonal-promo.jpg", "assets/seasonal-carnival.jpg", "assets/salon-products.jpg", "assets/spa-massage.jpg", "assets/makeup-brush.jpg", ...sharedBeauty];
    }
    return sharedBeauty.filter((img, i, arr) => arr.indexOf(img) === i);
  }

  function getBeautyImageForPost(post, biz, indexHint = null) {
    if (post && post.assignedImage && !indexHint) return post.assignedImage;
    const bizType = (biz?.type || "").toLowerCase();
    const text = `${post?.title || ""} ${post?.line || ""} ${post?.seasonTag || ""} ${post?.content?.idea || ""}`.toLowerCase();
    const rawSeed = indexHint !== null && indexHint !== undefined
      ? Number(indexHint)
      : (Number(post?.day || 0) + (post?.title || "").length);
    const seed = Math.abs(Number.isFinite(rawSeed) ? rawSeed : 0);

    if (indexHint === null || indexHint === undefined) {
      if (text.includes("carnaval") || text.includes("playa") || text.includes("verano") || text.includes("feriado") || text.includes("sol")) return "assets/seasonal-carnival.jpg";
      if (text.includes("navidad") || text.includes("fin de año") || text.includes("año viejo") || text.includes("madre") || text.includes("gift") || text.includes("regalo") || text.includes("black friday") || text.includes("preventa")) return "assets/seasonal-promo.jpg";
      if (text.includes("producto") || text.includes("serum") || text.includes("aceite")) return "assets/salon-products.jpg";
      if (text.includes("balayage") || text.includes("color") || text.includes("mecha") || text.includes("tinte")) return "assets/salon-balayage.jpg";
      if (text.includes("keratina") || text.includes("alisad") || text.includes("botox") || text.includes("brillo") || text.includes("hidrat")) return "assets/salon-keratin.jpg";
      if (text.includes("pedicure") || text.includes("pies")) return "assets/nails-pedicure.jpg";
      if (text.includes("uña") || text.includes("manic") || text.includes("acrílic")) return "assets/nails-softgel.jpg";
      if (text.includes("ceja") || text.includes("laminado")) return "assets/lashes-brows.jpg";
      if (text.includes("pestaña") || text.includes("lifting")) return "assets/lashes.jpg";
      if (text.includes("facial") || text.includes("limpieza") || text.includes("skin")) return "assets/skincare-facial.jpg";
      if (text.includes("novia") || text.includes("graduaci") || text.includes("evento") || text.includes("glam") || text.includes("maquill")) return "assets/makeup-bridal.jpg";
      if (text.includes("brocha") || text.includes("rubor") || text.includes("labial")) return "assets/makeup-brush.jpg";
      if (text.includes("spa") || text.includes("masaje") || text.includes("vela")) return "assets/spa-massage.jpg";
      if (bizType.includes("barber")) return text.includes("barba") ? "assets/barber-beard.jpg" : "assets/barber-fade.jpg";
      if (bizType.includes("otro")) return "assets/otro-emprendimiento.jpg";
    }
    const pool = Array.from(new Set(getNicheImagePool(biz)));
    return pool[seed % pool.length];
  }
  const getPostImage = getBeautyImageForPost;

  function canonicalCalFormat(fmt = "") {
    const f = String(fmt || "").toLowerCase();
    if (f.includes("reel") || f.includes("video")) return "Reel";
    if (f.includes("carrusel")) return "Carrusel";
    if (f.includes("historia")) return "Historia";
    if (f.includes("foto") || f.includes("post")) return "Foto";
    return "Reel";
  }

  function getPlanPostImageMap(plan, biz) {
    const map = {};
    if (!plan || !Array.isArray(plan.posts)) return map;
    const pool = Array.from(new Set(getNicheImagePool(biz)));
    const used = new Set();
    const sorted = plan.posts.slice().sort((a, b) => a.day - b.day);
    sorted.forEach((p, idx) => {
      if (p.customImage) {
        map[p.id] = p.customImage;
        return;
      }
      const preferred = getBeautyImageForPost(p, biz, null);
      if (preferred && !used.has(preferred)) {
        used.add(preferred);
        map[p.id] = preferred;
        return;
      }
      let pick = pool.find((img) => !used.has(img));
      if (!pick) {
        used.clear();
        pick = pool[idx % pool.length];
      }
      used.add(pick);
      map[p.id] = pick;
    });
    return map;
  }

  function ensurePlanCategoriesAndSeasonal(plan) {
    if (!plan || !Array.isArray(plan.posts) || !plan.posts.length) return;
    const sorted = plan.posts.slice().sort((a, b) => a.day - b.day);
    const cats = new Set(sorted.map((p) => canonicalCalFormat(p.format)));
    const targets = ["Reel", "Carrusel", "Historia", "Foto"];
    let changed = false;
    if (cats.size < Math.min(4, sorted.length)) {
      sorted.forEach((p, idx) => {
        if (p.status !== "Publicada") {
          const nextFmt = targets[idx % targets.length];
          if (canonicalCalFormat(p.format) !== nextFmt) {
            p.format = nextFmt;
            changed = true;
          }
        }
      });
    }

    const monthNum = getMonthNumberFromLabel(plan.monthLabel);
    const ecList = getEcuadorSeasonalForMonth(monthNum, state.business);
    const mktList = getMarketSocialTrends(state.business);
    const seenTitles = new Set();
    let ecCursor = 0;
    let mktCursor = 0;

    sorted.forEach((p) => {
      const norm = String(p.title || "").trim().toLowerCase();
      const isDup = !norm || seenTitles.has(norm);
      if (!isDup) {
        seenTitles.add(norm);
        return;
      }
      if (p.status === "Publicada") return;
      let chosen = null;
      while (ecCursor < ecList.length) {
        const cand = ecList[ecCursor++];
        if (!seenTitles.has(cand.ideaTitle.toLowerCase().slice(0, 40))) {
          chosen = {
            title: cand.ideaTitle.length > 44 ? cand.ideaTitle.slice(0, 41) + "..." : cand.ideaTitle,
            line: cand.name,
            seasonTag: cand.badge,
            trendTag: "",
            objective: "Aprovechar temporada Ecuador",
            idea: `${cand.name}: ${cand.angle}`,
            titulo: cand.hookResolved,
            hashtags: `${cand.hashtags} #${(state.business?.location || "Ecuador").replace(/\s+/g, "")}`
          };
          break;
        }
      }
      if (!chosen) {
        while (mktCursor < mktList.length) {
          const cand = mktList[mktCursor++];
          if (!seenTitles.has(cand.title.toLowerCase().slice(0, 40))) {
            chosen = {
              title: cand.title.length > 44 ? cand.title.slice(0, 41) + "..." : cand.title,
              line: "Tendencia 2026",
              seasonTag: "",
              trendTag: cand.tag,
              objective: "Alcance con tendencia actual",
              idea: `${cand.title} — ${cand.action}`,
              titulo: cand.title,
              hashtags: localHashtagPack(state.business)
            };
            break;
          }
        }
      }
      if (chosen) {
        p.title = chosen.title;
        p.line = chosen.line;
        p.seasonTag = chosen.seasonTag;
        p.trendTag = chosen.trendTag;
        p.objective = chosen.objective;
        p.content = {
          ...(p.content || {}),
          idea: chosen.idea,
          titulo: chosen.titulo,
          hashtags: chosen.hashtags
        };
        seenTitles.add(chosen.title.trim().toLowerCase());
        changed = true;
      }
    });

    const hasSeasonal = sorted.some((p) => p.seasonTag);
    if (!hasSeasonal && ecList[0]) {
      const targetS = sorted.find((p) => p.status !== "Publicada");
      if (targetS) {
        const ev = ecList[0];
        targetS.title = ev.ideaTitle.length > 44 ? ev.ideaTitle.slice(0, 41) + "..." : ev.ideaTitle;
        targetS.line = ev.name;
        targetS.seasonTag = ev.badge;
        targetS.objective = "Aprovechar temporada Ecuador";
        targetS.content = {
          ...(targetS.content || {}),
          idea: `${ev.name}: ${ev.angle}`,
          titulo: ev.hookResolved,
          hashtags: `${ev.hashtags} #${(state.business?.location || "Ecuador").replace(/\s+/g, "")}`
        };
        changed = true;
      }
    }
    if (changed) saveState();
  }

  function getPostWorkflowStatus(post) {
    const st = (post?.status || "Pendiente").toLowerCase();
    if (st === "publicada") return { label: "Publicada", cls: "pub" };
    if (st === "programada") return { label: "Programada", cls: "prog" };
    if (st === "en preparación" || st === "en preparacion") return { label: "En preparación", cls: "prep" };
    if (st === "idea") return { label: "Idea", cls: "idea" };
    const f = (post?.format || "").toLowerCase();
    if (f.includes("reel")) return { label: "Programada", cls: "prog" };
    if (f.includes("carrusel")) return { label: "En preparación", cls: "prep" };
    return { label: "Idea", cls: "idea" };
  }

  function getWeeklyOpportunity(biz) {
    return getNicheProfile(biz?.type, biz).opportunity;
  }

  function getRecommendedPostingWindow(post) {
    const net = (post?.network || "Instagram").toLowerCase();
    const fmt = (post?.format || "Reel").toLowerCase();
    if (net.includes("tiktok")) {
      return "Video vertical 15–20 s · Publicar Mar o Vie entre 18:30 y 20:30 hs (pico de descubrimiento local).";
    }
    if (fmt.includes("carrusel")) {
      return "Carrusel 4–5 láminas · Publicar Lun o Mié a las 12:30 hs (alto ratio de guardados y compartidos).";
    }
    if (fmt.includes("historia")) {
      return "Secuencia 3 historias con sticker de encuesta · Publicar entre 10:00 y 11:30 hs con link directo a WhatsApp.";
    }
    return "Reel vertical 15 s con luz natural · Publicar Jue o Sáb a las 19:00 hs cuando tus clientes planifican su cita.";
  }

  function slugifyBusiness(name) {
    return String(name || "mi-negocio")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "mi-negocio";
  }

  function getBioShareUrl(biz) {
    const slug = slugifyBusiness(biz?.name || state.business?.name || "mi-negocio");
    const base = window.location.protocol === "file:" ? "https://www.planconect.com/" : `${window.location.origin}${window.location.pathname}`;
    return `${base}#bio/${slug}`;
  }

  function getActiveBusinessTypeLabel(biz) {
    if (!biz) return "";
    if (biz.type === "Otro emprendimiento" && biz.customType) return biz.customType;
    return biz.type || "";
  }

  function getCurrentYearMonthKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function createMonthlyPlanSkeleton(biz, dateObj = new Date()) {
    const yr = dateObj.getFullYear();
    const mo = dateObj.getMonth();
    const fullNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    const shortNames = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    const firstDayJs = new Date(yr, mo, 1).getDay();
    const startOffset = (firstDayJs + 6) % 7; // Lunes = 0
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    return {
      id: `plan-${shortNames[mo]}-${yr}`,
      name: `Plan de ${fullNames[mo].toLowerCase()} ${yr}`,
      monthLabel: `${fullNames[mo]} ${yr}`,
      shortMonth: shortNames[mo],
      year: yr,
      startOffset,
      daysInMonth,
      todayDay: dateObj.getDate(),
      networks: ((biz && biz.networks) || []).filter((n) => n !== "WhatsApp Business"),
      status: "Activo",
      posts: []
    };
  }

  function ensureUsageState() {
    const curYm = getCurrentYearMonthKey();
    if (!state.usage || typeof state.usage !== "object" || (state.usage.month && state.usage.month !== curYm)) {
      state.usage = { month: curYm, ideas: 0, copys: 0, scripts: 0, tokens: 0 };
    }
    if (!state.usage.month) state.usage.month = curYm;
    if (state.usage.tokens === undefined) state.usage.tokens = 0;
    return state.usage;
  }

  function getActivePlanLimits() {
    const planKey = state.subscription || "Gratis";
    const def = PLAN_LIMITS[planKey] || PLAN_LIMITS.Gratis;
    const over = state?.adminData?.plansConfig?.[planKey];
    if (over && (over.ideas !== undefined || over.copys !== undefined || over.scripts !== undefined || over.tokens !== undefined)) {
      return {
        ideas: Number(over.ideas ?? def.ideas ?? 8),
        copys: Number(over.copys ?? def.copys ?? 4),
        scripts: Number(over.scripts ?? def.scripts ?? 2),
        tokens: Number(over.tokens ?? def.tokens ?? 12000),
        networks: Number(over.networks ?? def.networks ?? 1)
      };
    }
    return def;
  }

  function recordAdminActivity(action, detail = "") {
    if (!state?.adminData) return;
    state.adminData.activityLogs = state.adminData.activityLogs || [];
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mo = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][now.getMonth()];
    const hhmm = now.toTimeString().slice(0, 5);
    state.adminData.activityLogs.unshift({
      id: "LOG-" + Date.now(),
      date: `${dd} ${mo} ${now.getFullYear()} · ${hhmm}`,
      actor: state.session?.email || "Administración",
      action,
      detail
    });
    if (state.adminData.activityLogs.length > 40) state.adminData.activityLogs.length = 40;
  }

  function logAiError(context, detail) {
    if (!state?.adminData) return;
    state.adminData.aiErrorLogs = state.adminData.aiErrorLogs || [];
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    state.adminData.aiErrorLogs.unshift({
      id: "AIE-" + Date.now(),
      date: `${String(now.getDate()).padStart(2, "0")} dic · ${hhmm}`,
      businessName: state.business?.name || "Usuario",
      context,
      detail: String(detail || "Error al consultar proveedor IA")
    });
    if (state.adminData.aiErrorLogs.length > 25) state.adminData.aiErrorLogs.length = 25;
  }

  function promptPlanUpgrade(reasonText) {
    showToast(reasonText);
    openModal("Tu plan llegó al límite mensual", `
      <p class="lead">${escapeHtml(reasonText)}</p>
      <p class="hint" style="margin-top:8px">Para seguir generando ideas, copys, guiones o exportando este mes, actualiza al siguiente plan en <b>Mi Plan</b>.</p>
      <div class="foot" style="margin-top:16px">
        <button type="button" class="cta ghost sm" id="upg-close">Ahora no</button>
        <button type="button" class="cta sm" id="upg-go-plans">Mejorar mi plan ahora →</button>
      </div>
    `, () => {
      document.getElementById("upg-close").onclick = closeModal;
      document.getElementById("upg-go-plans").onclick = () => {
        closeModal();
        navigate("planes");
      };
    });
  }

  function consumePlanQuota(field, tokenWeight = 0) {
    if (state.session?.role === "admin") return true;
    const u = ensureUsageState();
    const lim = getActivePlanLimits();
    if ((u.tokens || 0) >= (lim.tokens || 12000)) {
      promptPlanUpgrade(`Alcanzaste los ${(lim.tokens || 12000).toLocaleString("es-EC")} tokens IA mensuales de tu plan (${displayPlanName(state.subscription)}).`);
      return false;
    }
    if (field === "calendar" || field === "competitor") {
      if ((u.tokens || 0) + tokenWeight > (lim.tokens || 12000) && (u.tokens || 0) > 0) {
        promptPlanUpgrade(`Te quedan pocos tokens en tu plan (${displayPlanName(state.subscription)}) para ejecutar esta generación con IA.`);
        return false;
      }
      return true;
    }
    if (field === "idea" || field === "titulo" || field === "all") {
      if (u.ideas >= lim.ideas) {
        promptPlanUpgrade(`Alcanzaste el límite de ${lim.ideas} ideas de tu plan (${displayPlanName(state.subscription)}).`);
        return false;
      }
      u.ideas += 1;
    }
    if (field === "copy" || field === "cta" || field === "hashtags" || field === "all") {
      if (u.copys >= lim.copys) {
        promptPlanUpgrade(`Alcanzaste el límite de ${lim.copys} copys de tu plan (${displayPlanName(state.subscription)}).`);
        return false;
      }
      u.copys += 1;
    }
    if (field === "guion" || field === "all") {
      if (u.scripts >= lim.scripts) {
        promptPlanUpgrade(`Alcanzaste el límite de ${lim.scripts} guiones de tu plan (${displayPlanName(state.subscription)}).`);
        return false;
      }
      u.scripts += 1;
    }
    return true;
  }

  async function requestAiGeneration(post, field = "all") {
    if (state.adminData?.aiControl?.killSwitch) {
      showToast("IA pausada temporalmente por administración (Kill Switch activo)");
      return { ok: false, usedLiveAi: false };
    }
    if (!consumePlanQuota(field)) return { ok: false, usedLiveAi: false };

    const mainAcc = state.adminData?.accounts?.find((a) => a.isMainDemo || a.businessName === state.business.name);
    let usedLiveAi = false;
    let provider = "Asistente local";
    const activePlan = getActivePlan();
    const activeMonth = getMonthNumberFromLabel(activePlan?.monthLabel || "");
    const ecSeason = getEcuadorSeasonalForMonth(activeMonth, state.business)[0];
    const mktTrend = getMarketSocialTrends(state.business).find((t) => t.network === post.network) || getMarketSocialTrends(state.business)[0];

    if (isPhpBackendHost()) {
      try {
        const res = await fetch("api/ai.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "post",
            field,
            email: state.session.email || "",
            monthNum: activeMonth,
            seasonHint: post.seasonTag || ecSeason?.name || "",
            trendHint: mktTrend?.title || "",
            business: state.business,
            post: { title: post.title, format: post.format, network: post.network, objective: post.objective, line: post.line }
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.killSwitch) {
            showToast("IA pausada por administración");
            return { ok: false, usedLiveAi: false };
          }
          if (data && data.usedLiveAi && data.content) {
            usedLiveAi = true;
            provider = data.provider || "IA";
            const c = data.content;
            if (field === "all" || field === "idea") if (c.idea) post.content.idea = String(c.idea);
            if (field === "all" || field === "titulo") if (c.titulo) post.content.titulo = String(c.titulo);
            if (field === "all" || field === "copy") if (c.copy) post.content.copy = String(c.copy);
            if (field === "all" || field === "cta") if (c.cta) post.content.cta = String(c.cta);
            if (field === "all" || field === "hashtags") if (c.hashtags) post.content.hashtags = String(c.hashtags);
            if ((field === "all" || field === "guion") && Array.isArray(c.guion) && c.guion.length) {
              post.content.guion = c.guion.map(String);
            }
            const usedTok = Number(data.tokensUsed || 450);
            const u = ensureUsageState();
            u.tokens = (u.tokens || 0) + usedTok;
            if (mainAcc) {
              mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + usedTok;
              mainAcc.scriptsCount = (mainAcc.scriptsCount || 0) + (field === "all" || field === "guion" ? 1 : 0);
            }
          } else if (data && data.reason) {
            logAiError(`Crear publicación (${field})`, data.reason);
          }
        } else {
          logAiError(`Crear publicación (${field})`, `HTTP ${res.status}`);
        }
      } catch (err) {
        logAiError(`Crear publicación (${field})`, err?.message || "Tiempo de espera agotado");
      }
    }

    if (!usedLiveAi) {
      if (field === "all") {
        ["idea", "titulo", "copy", "cta", "guion", "hashtags"].forEach((f) => generateVariation(post, f));
      } else {
        generateVariation(post, field);
      }
      const fallbackTok = field === "all" ? 650 : 180;
      const u = ensureUsageState();
      u.tokens = (u.tokens || 0) + fallbackTok;
      if (mainAcc) {
        mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + fallbackTok;
        if (field === "all" || field === "guion") mainAcc.scriptsCount = (mainAcc.scriptsCount || 0) + 1;
      }
    }

    if (state.adminData?.aiControl) {
      state.adminData.aiControl.apiSpendMonthUsd = Number(((state.adminData.aiControl.apiSpendMonthUsd || 0) + 0.01).toFixed(2));
    }
    saveState();
    showToast(usedLiveAi ? `✨ Generado con IA (${provider})` : (field === "all" ? "Contenido regenerado por completo" : "Nueva versión generada"));
    render();
    return { ok: true, usedLiveAi };
  }

  async function enrichBusinessWorkspaceWithAi({ overwriteDescription = false } = {}) {
    if (!isPhpBackendHost() || state.adminData?.aiControl?.killSwitch) return false;
    try {
      const activeMonth = getMonthNumberFromLabel(getActivePlan()?.monthLabel || "");
      const ecSeason = getEcuadorSeasonalForMonth(activeMonth, state.business)[0];
      const mktTrend = getMarketSocialTrends(state.business)[0];
      const res = await fetch("api/ai.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "business_plan",
          email: state.session.email || "",
          monthNum: activeMonth,
          seasonHint: ecSeason?.name || "",
          trendHint: mktTrend?.title || "",
          business: state.business
        })
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || data.killSwitch || !data.usedLiveAi || !data.content) return false;

      const c = data.content;
      if (c.description && (overwriteDescription || !state.business.description)) {
        state.business.description = String(c.description);
      }
      if (c.diagnosis && typeof c.diagnosis === "object") {
        ["caracteristicas", "publico", "necesidades", "diferenciadores", "oportunidades"].forEach((k) => {
          if (Array.isArray(c.diagnosis[k]) && c.diagnosis[k].length) {
            state.diagnosis[k] = c.diagnosis[k].slice(0, 4).map(String);
          }
        });
      }
      if (c.strategy && typeof c.strategy === "object") {
        ["objetivos", "estrategias"].forEach((k) => {
          if (Array.isArray(c.strategy[k]) && c.strategy[k].length) {
            state.strategy[k] = c.strategy[k].slice(0, 4).map(String);
          }
        });
      }

      const selectedFormats = state.business.preferredFormats?.length
        ? state.business.preferredFormats
        : ["Reel", "Carrusel", "Historia"];

      if (Array.isArray(c.lines) && c.lines.length) {
        state.thematicLines = c.lines.slice(0, 5).map((l, idx) => ({
          id: `l_ai_${idx + 1}`,
          title: String(l.title || `Línea ${idx + 1}`),
          active: true,
          pilar: String(l.pilar || "Educativo"),
          formats: selectedFormats.slice(0, 2),
          example: String(l.example || l.ideas?.[0] || l.title || ""),
          frequency: idx < 2 ? "Cada semana" : "Cada 2 semanas",
          ideas: Array.isArray(l.ideas) && l.ideas.length ? l.ideas.map(String) : [String(l.example || l.title || "Contenido de valor")]
        }));
        state.assetsBank = state.thematicLines.slice(0, 3).map((l, idx) => ({
          id: `ast-ai-${idx + 1}`,
          service: l.title,
          stage: l.pilar === "Prueba social" ? "Antes y Después" : l.pilar === "Educativo" ? "Proceso y tips" : "Promoción directa",
          title: l.example || l.ideas?.[0] || l.title,
          img: getBeautyImageForPost({ title: l.title, line: l.title, day: idx + 1 }, state.business, idx)
        }));
        buildCalendarFromLines(getActivePlan());
      }

      const plan = getActivePlan();
      if (plan && Array.isArray(plan.posts) && Array.isArray(c.posts) && c.posts.length) {
        plan.posts.forEach((p, idx) => {
          const src = c.posts[idx % c.posts.length];
          if (!src || typeof src !== "object") return;
          const ideaText = String(src.idea || src.titulo || p.content.idea || p.title);
          p.title = ideaText.length > 44 ? ideaText.slice(0, 41) + "..." : ideaText;
          p.content = {
            idea: ideaText,
            titulo: String(src.titulo || p.content.titulo),
            copy: String(src.copy || p.content.copy),
            cta: String(src.cta || p.content.cta),
            guion: Array.isArray(src.guion) && src.guion.length ? src.guion.map(String) : p.content.guion,
            hashtags: String(src.hashtags || p.content.hashtags)
          };
        });
      }

      const mainAcc = state.adminData?.accounts?.find((a) => a.isMainDemo || a.businessName === state.business.name);
      if (mainAcc) {
        mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + Number(data.tokensUsed || 950);
      }
      if (state.adminData?.aiControl) {
        state.adminData.aiControl.apiSpendMonthUsd = Number(((state.adminData.aiControl.apiSpendMonthUsd || 0) + 0.02).toFixed(2));
      }
      saveState();
      return true;
    } catch {
      return false;
    }
  }

  function getHeatmapProfile(network = "Instagram") {
    const hours = ["08:00", "11:00", "14:00", "17:00", "19:00", "21:00"];
    const days = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
    const matrices = {
      Instagram: [
        [54, 62, 60, 74, 86, 68],
        [68, 76, 72, 82, 90, 75],
        [66, 78, 70, 84, 89, 77],
        [70, 81, 75, 88, 96, 80],
        [64, 84, 79, 86, 92, 74],
        [58, 94, 82, 78, 76, 65],
        [48, 72, 74, 83, 88, 79]
      ],
      TikTok: [
        [52, 60, 66, 76, 84, 88],
        [56, 64, 71, 80, 89, 91],
        [58, 68, 74, 83, 90, 93],
        [62, 70, 76, 85, 94, 96],
        [60, 74, 80, 88, 95, 92],
        [55, 82, 86, 84, 88, 90],
        [50, 76, 84, 86, 91, 94]
      ],
      Facebook: [
        [62, 70, 68, 72, 82, 66],
        [66, 74, 72, 78, 86, 70],
        [68, 79, 74, 80, 88, 72],
        [70, 82, 76, 84, 91, 74],
        [64, 78, 75, 80, 85, 68],
        [60, 88, 76, 72, 70, 60],
        [54, 76, 74, 78, 84, 72]
      ]
    };
    const m = matrices[network] || matrices.Instagram;
    const toLv = (s) => (s >= 90 ? 5 : s >= 82 ? 4 : s >= 74 ? 3 : s >= 64 ? 2 : 1);
    let best = { day: "Jue", hour: "19:00", score: 0 };
    const cells = hours.map((hour, hIdx) => ({
      hour,
      slots: days.map((day, dIdx) => {
        const score = m[dIdx][hIdx];
        if (score > best.score) best = { day, hour, score };
        return { day, hour, score, lv: toLv(score) };
      })
    }));
    return { days, hours, rows: cells, best };
  }

  function resizeUploadImage(file, maxW = 900, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / Math.max(1, img.width));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        callback(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function downloadCalendarIcs(plan, singlePost = null) {
    const list = singlePost
      ? [singlePost]
      : ((plan && Array.isArray(plan.posts) ? plan.posts : []).slice().sort((a, b) => a.day - b.day));
    if (!list.length) {
      showToast("No hay publicaciones programadas este mes todavía");
      return;
    }
    const yr = Number(plan?.year || new Date().getFullYear());
    const moNum = String(getMonthNumberFromLabel(plan?.monthLabel || plan?.shortMonth || "")).padStart(2, "0");
    const cleanText = (v) => String(v || "").replace(/\r?\n/g, "\\n").replace(/[,;]/g, " ");

    const events = list.map((p) => {
      const dd = String(p.day || 1).padStart(2, "0");
      const ymd = `${yr}${moNum}${dd}`;
      const rawTime = String(p.scheduledTime || "19:00").replace(/[^0-9:]/g, "");
      const [hhRaw, mmRaw] = rawTime.split(":");
      const hh = String(Math.min(23, Math.max(0, Number(hhRaw) || 19))).padStart(2, "0");
      const mm = String(Math.min(59, Math.max(0, Number(mmRaw) || 0))).padStart(2, "0");
      const endMins = Number(hh) * 60 + Number(mm) + 30;
      const endH = String(Math.min(23, Math.floor(endMins / 60))).padStart(2, "0");
      const endM = String(endMins % 60).padStart(2, "0");
      const desc = cleanText(
        `Red: ${p.network} (${p.format}) · Hora: ${hh}:${mm}\nGancho: ${p.content?.titulo || p.title}\nCopy: ${p.content?.copy || ""}\nCTA: ${p.content?.cta || ""}`
      );
      return [
        "BEGIN:VEVENT",
        `UID:pc-${p.id || ymd}-${dd}@planconect.com`,
        `DTSTAMP:${yr}${moNum}01T120000Z`,
        `DTSTART:${ymd}T${hh}${mm}00`,
        `DTEND:${ymd}T${endH}${endM}00`,
        `SUMMARY:PlanConect (${p.network} · ${p.format}): ${cleanText(p.title)}`,
        `DESCRIPTION:${desc}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT60M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Recordatorio PlanConect: hoy toca publicar",
        "END:VALARM",
        "END:VEVENT"
      ].join("\r\n");
    }).join("\r\n");

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//PlanConect//Calendario Editorial//ES",
      events,
      "END:VCALENDAR"
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = singlePost
      ? `planconect-dia-${String(singlePost.day).padStart(2, "0")}-${slugifyBusiness(singlePost.title)}.ics`
      : `planconect-${slugifyBusiness(plan?.monthLabel || "mes-completo")}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(singlePost
      ? "Publicación descargada (.ics) para tu calendario"
      : `Calendario mensual completo (${list.length} publicaciones) listo para importar en Google / Apple Calendar`);
  }

  function openWhatsAppReminder(post, biz) {
    if (!post) return;
    const rawWa = (biz?.socialLinks?.whatsapp || "").replace(/\D/g, "");
    const wk = post.weekday || "próximo";
    const hr = post.scheduledTime || "19:00";
    const lines = [
      `Hola ${biz?.name || ""}, no te olvides de que el día ${wk} ${post.day} a las ${hr} debes hacer tu publicación en ${post.network} (${post.format}) sobre: "${post.title}".`,
      `🎯 Gancho: ${post.content?.titulo || ""}`,
      `📝 Copy: ${post.content?.copy || ""}`,
      `📲 CTA: ${post.content?.cta || ""}`
    ];
    const msg = encodeURIComponent(lines.join("\n"));
    const targetUrl = rawWa ? `https://wa.me/${rawWa}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(targetUrl, "_blank", "noopener");
    showToast("Recordatorio preparado en WhatsApp");
  }

  function getPendingReminders(plan) {
    if (!plan || !Array.isArray(plan.posts)) return [];
    const today = Number(plan.todayDay || 3);
    return plan.posts
      .filter((p) => p.status !== "Publicada")
      .sort((a, b) => a.day - b.day)
      .map((p) => ({
        ...p,
        urgency: p.day < today ? "Atrasada" : p.day === today ? "Hoy toca publicar" : "Próxima"
      }));
  }

  async function loadMyWaReminders() {
    if (!isPhpBackendHost() || !state.session?.email) return [];
    try {
      const res = await fetch(`api/whatsapp.php?action=list&onlyMine=1&email=${encodeURIComponent(state.session.email)}`);
      const data = await res.json();
      return (res.ok && data?.ok && Array.isArray(data.reminders)) ? data.reminders : [];
    } catch {
      return [];
    }
  }

  function openRemindersModal() {
    const plan = getActivePlan();
    const pending = getPendingReminders(plan).slice(0, 8);
    const waCfg = state.adminData?.whatsappConfig || {};
    const waReady = waCfg.enabled !== false && !!waCfg.phoneId && !!waCfg.hasToken;
    const savedPhone = state.business?.socialLinks?.whatsapp || "";
    const savedLead = state.business?.reminderLeadMode || "60m";

    openModal("Recordatorios automáticos de publicación", `
      <div style="padding:10px 12px;border-radius:12px;background:${waReady ? "#ECFDF5" : "#FFFBEB"};border:1px solid ${waReady ? "#A7F3D0" : "#FDE68A"};font-size:12.5px;color:${waReady ? "#065F46" : "#92400E"};margin-bottom:12px">
        ${waReady
          ? `<b>WhatsApp automático activo:</b> PlanConect te enviará recordatorios a tu número antes de cada publicación programada.`
          : `<b>Cola de recordatorios lista:</b> Puedes programar tus fechas ahora y también abrir el mensaje en 1 clic por WhatsApp mientras se conecta el Token de Meta Cloud API en Admin.`}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="f">Tu número de WhatsApp (Ecuador)
          <input type="text" id="rem-wa-phone" value="${escapeHtml(savedPhone)}" placeholder="Ej. 0991234567 o +593991234567">
        </label>
        <label class="f">Cuándo enviarte el recordatorio
          <select id="rem-wa-lead">
            <option value="60m" ${savedLead === "60m" ? "selected" : ""}>1 hora antes de la publicación</option>
            <option value="30m" ${savedLead === "30m" ? "selected" : ""}>30 minutos antes</option>
            <option value="exact" ${savedLead === "exact" ? "selected" : ""}>A la hora exacta</option>
            <option value="morning_08" ${savedLead === "morning_08" ? "selected" : ""}>El mismo día a las 08:00</option>
          </select>
        </label>
      </div>
      ${pending.length ? `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px">
          <span class="hint">${pending.length} publicación(es) pendiente(s) en tu plan actual</span>
          <button type="button" class="cta sm" id="btn-rem-schedule-all">🤖 Programar envíos automáticos (${pending.length})</button>
        </div>
        <div id="rem-auto-queue" style="margin-top:12px"></div>
        <p class="lead" style="margin:14px 0 6px;font-size:13.5px"><b>O envíate / guarda manualmente cada publicación:</b></p>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:220px;overflow-y:auto">
          ${pending.map((p) => `
            <div style="padding:10px 12px;border:1px solid #EAE2F6;border-radius:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <span class="chip ${p.day <= (plan.todayDay || 3) ? "his" : "car"}" style="font-size:11px">${escapeHtml(p.urgency)} · ${p.day} ${escapeHtml(plan.shortMonth)} · ${escapeHtml(p.scheduledTime || "19:00")}</span>
                <b style="display:block;margin-top:4px;font-size:14px">${escapeHtml(p.title)}</b>
              </div>
              <div class="acts">
                <button type="button" class="cta ghost sm" data-rem-ics="${escapeHtml(p.id)}">📆 .ics</button>
                <button type="button" class="cta sm" data-rem-wa="${escapeHtml(p.id)}">📲 WhatsApp</button>
              </div>
            </div>
          `).join("")}
        </div>
      ` : `<p class="lead" style="margin-top:12px">Aún no tienes publicaciones programadas. Completa tu perfil para crear tu calendario.</p>`}
      <div class="foot" style="margin-top:16px">
        <button type="button" class="cta ghost sm" id="rem-close">Cerrar</button>
      </div>
    `, () => {
      document.getElementById("rem-close").onclick = closeModal;

      const renderQueueList = async () => {
        const box = document.getElementById("rem-auto-queue");
        if (!box || !isPhpBackendHost() || !state.session?.email) return;
        const rows = await loadMyWaReminders();
        if (!rows.length) {
          box.innerHTML = "";
          return;
        }
        box.innerHTML = `
          <div class="rem-item-box">
            <b style="font-size:12.5px">Cola automática guardada (${rows.length})</b>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:130px;overflow-y:auto">
              ${rows.slice(0, 6).map((r) => `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px">
                  <span><b>${escapeHtml(r.post_title)}</b> · ${escapeHtml(r.remind_at)}</span>
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="chip ${r.status === "sent" ? "ok" : r.status === "failed" ? "pend" : "car"}" style="font-size:11px">${r.status === "sent" ? "Enviado" : r.status === "failed" ? "Error" : "Programado"}</span>
                    ${r.status === "pending" ? `<button type="button" class="cta ghost sm" style="padding:2px 8px;font-size:11px" data-rem-cancel="${escapeHtml(r.id)}">Quitar</button>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        `;
        box.querySelectorAll("[data-rem-cancel]").forEach((cBtn) => {
          cBtn.onclick = async () => {
            await fetch("api/whatsapp.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "cancel_reminder",
                email: state.session?.email || "",
                id: Number(cBtn.getAttribute("data-rem-cancel"))
              })
            }).catch(() => {});
            showToast("Recordatorio cancelado");
            renderQueueList();
          };
        });
      };

      renderQueueList();

      const schedBtn = document.getElementById("btn-rem-schedule-all");
      if (schedBtn) {
        schedBtn.onclick = async () => {
          const phone = (document.getElementById("rem-wa-phone")?.value || "").trim();
          const leadMode = document.getElementById("rem-wa-lead")?.value || "60m";
          if (!phone) {
            showToast("Ingresa tu número de WhatsApp (ej. 0991234567)");
            return;
          }
          state.business.socialLinks = state.business.socialLinks || {};
          state.business.socialLinks.whatsapp = phone;
          state.business.reminderLeadMode = leadMode;
          saveState();

          if (!isPhpBackendHost() || !state.session?.email) {
            showToast("Número guardado. En planconect.com se programan en el servidor MySQL.");
            return;
          }

          schedBtn.disabled = true;
          schedBtn.textContent = "Programando...";
          try {
            const res = await fetch("api/whatsapp.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "schedule_batch",
                email: state.session.email,
                businessName: state.business.name || "Tu emprendimiento",
                phone,
                leadMode,
                posts: pending.map((p) => ({
                  planKey: plan.id || "plan-actual",
                  year: plan.year || new Date().getFullYear(),
                  monthLabel: plan.month || plan.shortMonth || "",
                  day: p.day,
                  weekday: p.weekday || "próximo",
                  scheduledTime: p.scheduledTime || "19:00",
                  title: p.title,
                  network: p.network || "Instagram",
                  format: p.format || "Reel",
                  postKey: p.id
                }))
              })
            });
            const data = await res.json();
            if (res.ok && data?.ok) {
              showToast(`${data.scheduledCount} recordatorio(s) programado(s) para ${data.phoneE164}`);
              await renderQueueList();
            } else {
              showToast(data?.error || "No se pudieron programar los recordatorios");
            }
          } catch {
            showToast("Error de conexión al programar recordatorios");
          } finally {
            schedBtn.disabled = false;
            schedBtn.textContent = `🤖 Programar envíos automáticos (${pending.length})`;
          }
        };
      }

      document.querySelectorAll("[data-rem-ics]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = plan.posts.find((x) => x.id === btn.getAttribute("data-rem-ics"));
          if (p) downloadCalendarIcs(plan, p);
        });
      });
      document.querySelectorAll("[data-rem-wa]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = plan.posts.find((x) => x.id === btn.getAttribute("data-rem-wa"));
          if (p) openWhatsAppReminder(p, state.business);
        });
      });
    });
  }

  // Pure-JS ISO-18004 QR Code Matrix Encoder (Byte Mode, Versions 2..5, ECC Level L)
  function generateQrMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text || "https://www.planconect.com")));
    const specs = [
      { ver: 2, size: 25, total: 44, ecc: 10, maxBytes: 32, align: [6, 18] },
      { ver: 3, size: 29, total: 70, ecc: 15, maxBytes: 53, align: [6, 22] },
      { ver: 4, size: 33, total: 100, ecc: 20, maxBytes: 78, align: [6, 26] },
      { ver: 5, size: 37, total: 134, ecc: 26, maxBytes: 106, align: [6, 30] }
    ];
    const spec = specs.find((s) => bytes.length <= s.maxBytes) || specs[specs.length - 1];
    const clipped = bytes.slice(0, spec.maxBytes);
    const dataCount = spec.total - spec.ecc;

    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(4, 4); // Byte mode
    pushBits(clipped.length, 8);
    clipped.forEach((b) => pushBits(b, 8));
    for (let i = 0; i < 4 && bits.length < dataCount * 8; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    for (let i = 0; bits.length < dataCount * 8; i++) pushBits(padBytes[i % 2], 8);

    const dataCw = [];
    for (let i = 0; i < dataCount; i++) {
      let val = 0;
      for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
      dataCw.push(val);
    }

    const gfExp = new Array(512);
    const gfLog = new Array(256).fill(0);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      gfExp[i] = x;
      gfLog[x] = i;
      x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
    for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

    let gen = [1];
    for (let i = 0; i < spec.ecc; i++) {
      const next = new Array(gen.length + 1).fill(0);
      const factor = gfExp[i];
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], factor);
      }
      gen = next;
    }

    const msg = dataCw.concat(new Array(spec.ecc).fill(0));
    for (let i = 0; i < dataCount; i++) {
      const coef = msg[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
    const allCw = dataCw.concat(msg.slice(dataCount));

    const N = spec.size;
    const mod = Array.from({ length: N }, () => new Array(N).fill(null));
    const isFn = Array.from({ length: N }, () => new Array(N).fill(false));

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= N || c < 0 || c >= N) continue;
          const dark = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          mod[r][c] = dark ? 1 : 0;
          isFn[r][c] = true;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, N - 7);
    drawFinder(N - 7, 0);

    for (let i = 8; i < N - 8; i++) {
      mod[6][i] = mod[i][6] = (i % 2 === 0 ? 1 : 0);
      isFn[6][i] = isFn[i][6] = true;
    }

    const pos = spec.align;
    pos.forEach((ar) => {
      pos.forEach((ac) => {
        if (isFn[ar][ac]) return;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            mod[ar + dr][ac + dc] = dark ? 1 : 0;
            isFn[ar + dr][ac + dc] = true;
          }
        }
      });
    });

    mod[4 * spec.ver + 9][8] = 1;
    isFn[4 * spec.ver + 9][8] = true;

    // Reserve format info cells (Mask 0 + ECC L => 0x77c4)
    const fmt = 0x77c4;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      if (i < 6) mod[8][i] = bit;
      else if (i < 8) mod[8][i + 1] = bit;
      else mod[14 - i][8] = bit;

      if (i < 8) mod[N - 1 - i][8] = bit;
      else mod[8][N - 15 + i] = bit;
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (mod[r][c] !== null) isFn[r][c] = true;
      }
    }

    const streamBits = [];
    allCw.forEach((cw) => { for (let b = 7; b >= 0; b--) streamBits.push((cw >> b) & 1); });
    let bi = 0;
    let dir = -1;
    for (let c = N - 1; c >= 1; c -= 2) {
      if (c === 6) c--;
      for (let i = 0; i < N; i++) {
        const r = dir === -1 ? N - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const cc = c - dc;
          if (!isFn[r][cc]) {
            const bit = bi < streamBits.length ? streamBits[bi++] : 0;
            const mask = ((r + cc) % 2 === 0) ? 1 : 0;
            mod[r][cc] = bit ^ mask;
          }
        }
      }
      dir = -dir;
    }
    return mod;
  }

  function renderQrSvg(text, px = 168) {
    const m = generateQrMatrix(text);
    const n = m.length;
    const rects = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (m[r][c]) rects.push(`<rect x="${c}" y="${r}" width="1" height="1"/>`);
      }
    }
    return `<svg width="${px}" height="${px}" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="Código QR de Link-in-Bio"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#FFFFFF"/><g fill="#2B1A42">${rects.join("")}</g></svg>`;
  }

  function downloadQrPng(text, filename = "qr-link-in-bio.png") {
    const m = generateQrMatrix(text);
    const n = m.length;
    const scale = 10;
    const pad = 20;
    const dim = n * scale + pad * 2;
    const canvas = document.createElement("canvas");
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#2B1A42";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (m[r][c]) ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
      }
    }
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = filename;
    a.click();
    showToast("Código QR descargado");
  }

  let socialSvgUid = 0;

  function renderSocialIcon(network, size = 20) {
    const n = (network || "").toLowerCase();
    const label = escapeHtml(network || "Red social");
    const uid = ++socialSvgUid;

    if (n.includes("instagram")) {
      return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
        <defs><linearGradient id="ig-${uid}" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#F58529"/><stop offset="50%" stop-color="#DD2A7B"/><stop offset="100%" stop-color="#8134AF"/></linearGradient></defs>
        <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#ig-${uid})"/>
        <circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" stroke-width="2"/>
        <circle cx="17.2" cy="6.8" r="1.2" fill="#fff"/>
      </svg></span>`;
    }

    if (n.includes("tiktok")) {
      return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
        <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#111111"/>
        <path d="M14.4 5.5c.6 1.5 1.8 2.5 3.4 2.7v2.3c-1.2 0-2.4-.4-3.4-1v4.7a4.6 4.6 0 1 1-4.6-4.6c.3 0 .6 0 .9.1v2.4a2.2 2.2 0 1 0 1.4 2.1V5.5h2.3z" fill="#25F4EE" transform="translate(-0.6,-0.4)"/>
        <path d="M14.4 5.5c.6 1.5 1.8 2.5 3.4 2.7v2.3c-1.2 0-2.4-.4-3.4-1v4.7a4.6 4.6 0 1 1-4.6-4.6c.3 0 .6 0 .9.1v2.4a2.2 2.2 0 1 0 1.4 2.1V5.5h2.3z" fill="#FE2C55" transform="translate(0.6,0.4)"/>
        <path d="M14.4 5.5c.6 1.5 1.8 2.5 3.4 2.7v2.3c-1.2 0-2.4-.4-3.4-1v4.7a4.6 4.6 0 1 1-4.6-4.6c.3 0 .6 0 .9.1v2.4a2.2 2.2 0 1 0 1.4 2.1V5.5h2.3z" fill="#FFFFFF"/>
      </svg></span>`;
    }

    if (n.includes("facebook")) {
      return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
        <circle cx="12" cy="12" r="10.5" fill="#1877F2"/>
        <path d="M13.4 20v-7.1h2.4l.4-2.8h-2.8V8.3c0-.8.2-1.4 1.4-1.4h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2h-2.5v2.8h2.5V20h3z" fill="#fff"/>
      </svg></span>`;
    }

    if (n.includes("whatsapp")) {
      return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
        <path d="M12 2a9.9 9.9 0 0 0-8.6 14.9L2.2 22l5.3-1.3A9.9 9.9 0 1 0 12 2z" fill="#25D366"/>
        <path d="M16.9 14.3c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1-.2.2-.6.8-.8.9-.1.1-.3.2-.5.1-1-.5-1.8-1.1-2.5-2-.2-.3.2-.4.5-1 .1-.2 0-.3 0-.5-.1-.1-.5-1.3-.7-1.7-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.4-.9 2.2 0 1.3.9 2.6 1.1 2.8.1.2 1.8 2.9 4.5 4 .6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1-.1-.1-.3-.2-.5-.3z" fill="#fff"/>
      </svg></span>`;
    }

    if (n.includes("llamada")) {
      return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
        <circle cx="12" cy="12" r="10.5" fill="#7D6689"/>
        <path d="M16.3 14.7c-.8-.1-1.6-.3-2.3-.6-.3-.1-.7 0-.9.2l-1 1a8.8 8.8 0 0 1-3.9-3.9l1-1c.2-.2.3-.6.2-.9-.3-.7-.5-1.5-.6-2.3 0-.4-.4-.7-.8-.7H6.2c-.5 0-.9.4-.8.9.5 5.4 4.8 9.7 10.2 10.2.5.1.9-.3.9-.8v-1.8c0-.4-.3-.8-.7-.8z" fill="#fff"/>
      </svg></span>`;
    }

    return `<span class="social-ico" title="${label}" aria-label="${label}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">
      <circle cx="12" cy="12" r="10.5" fill="#E8C9C3"/>
      <path d="M12 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-5 9.5c0-2.1 2.2-3.5 5-3.5s5 1.4 5 3.5V18H7v-1.5z" fill="#39323B"/>
    </svg></span>`;
  }

  function renderSocialIcons(networks, size = 20) {
    if (!networks || !networks.length) return `<span class="hint">—</span>`;
    return `<span class="social-row">${networks.map((n) => renderSocialIcon(n, size)).join("")}</span>`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const clean = (name || "").trim();
    if (!clean) return "[N]";
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function renderLogoContent(name) {
    if (state && state.business && state.business.logoDataUrl) {
      return `<img src="${state.business.logoDataUrl}" alt="Logo de ${escapeHtml(name || "negocio")}">`;
    }
    return escapeHtml(getInitials(name));
  }

  function resizeLogoFile(file, onDone) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Selecciona un archivo de imagen (PNG, JPG o WEBP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/png", 0.9);
        onDone(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function sendVerificationEmail(email, name, code = "", mode = "verify_link") {
    const cfg = (state.adminData && state.adminData.integrations) || {};
    if (mode === "verify_link" && !isLocalApiHost() && window.location.protocol.startsWith("http")) {
      try {
        const res = await fetch("api/send-verification.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify_link", email, name, fromEmail: cfg.fromEmail || "" })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.sent) {
            return {
              sent: true,
              via: data.provider === "smtp" ? "SMTP Autenticado" : "Hostinger Correo",
              pollNonce: data.pollNonce || ""
            };
          }
          if (data && data.pollNonce) {
            return { sent: false, via: "No enviado (revisa configuración SMTP)", pollNonce: data.pollNonce };
          }
        }
      } catch {}
    }
    // Recovery (6-digit code) or EmailJS fallback
    if (cfg.emailjsServiceId && cfg.emailjsTemplateId && cfg.emailjsPublicKey) {
      try {
        const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: cfg.emailjsServiceId,
            template_id: cfg.emailjsTemplateId,
            user_id: cfg.emailjsPublicKey,
            template_params: { to_email: email, to_name: name, verification_code: code, app_name: "PlanConect" }
          })
        });
        if (res.ok) return { sent: true, via: "EmailJS", pollNonce: "" };
      } catch {}
    }
    if (!isLocalApiHost() && window.location.protocol.startsWith("http")) {
      try {
        const res = await fetch("api/send-verification.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: mode === "recovery" ? "recovery" : "verify_link", email, name, code, fromEmail: cfg.fromEmail || "" })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.sent) {
            return {
              sent: true,
              via: data.provider === "smtp" ? "SMTP Autenticado" : "Hostinger Correo",
              pollNonce: data.pollNonce || ""
            };
          }
        }
      } catch {}
    }
    return { sent: false, via: "Vista previa local", pollNonce: "" };
  }

  function defaultState() {
    return {
      session: {
        loggedIn: false,
        role: "user",
        remember: false,
        userName: "",
        email: "",
        emailVerified: true,
        pendingVerification: null,
        password: "",
        googleOrigin: "login",
        recoveryStep: 1,
        recoveryEmail: "",
        recoveryCode: "",
        onboardingStep: 2,
        onboardingDone: true
      },
      subscription: "Gratis",
      business: {
        customType: "",
        name: "",
        logoDataUrl: "",
        type: "",
        description: "",
        services: "",
        location: "",
        priceTier: "Medio",
        sectorLabel: "Belleza",
        networks: ["Instagram", "TikTok", "WhatsApp Business"],
        socialLinks: { instagram: "", tiktok: "", facebook: "", whatsapp: "" },
        reminderLeadMode: "60m",
        servicesCatalog: [],
        tones: ["Cercano"],
        audience: "",
        audienceNeed: "",
        bookingChannel: "WhatsApp",
        peakTime: "Tardes y fines de semana",
        monthlyGoal: "Aumentar las reservas",
        postsPerWeek: 2,
        preferredFormats: ["Reel", "Carrusel", "Historia", "Foto"],
        bookingCount: 0,
        profileCompleted: false
      },
      assetsBank: [],
      funnel: { linkClicks: 0, whatsappBookings: 0 },
      diagnosis: {
        caracteristicas: [],
        publico: [],
        necesidades: [],
        diferenciadores: [],
        oportunidades: [],
        competitors: ["", "", ""],
        competitorNetworks: ["Instagram", "Instagram", "TikTok"],
        competitorNotes: ["Pocas publicaciones educativas", "Solo promociones", "No muestran detrás de cámaras"],
        competitorStrengths: ["", "", ""],
        competitorSummary: "",
        competitorInsights: [],
        competitorAdvantages: [],
        competitorPosts: []
      },
      strategy: {
        objetivos: [],
        estrategias: [],
        pilares: [
          { tag: "Educativo", chipClass: "car", title: "Cuidado en casa", desc: "Consejos que te posicionan como experta" },
          { tag: "Comercial", chipClass: "his", title: "Promociones", desc: "Servicios y ofertas con fecha límite" },
          { tag: "Entretenimiento", chipClass: "reel", title: "Tendencias", desc: "Videos cortos y novedades del momento" },
          { tag: "Confianza", chipClass: "fot", title: "Testimonios", desc: "Resultados y opiniones de clientes" }
        ],
        recomendacion: "prioriza el contenido educativo y de confianza antes de las promociones."
      },
      thematicLines: [],
      ui: {
        darkMode: false,
        calendarFilter: "Todas",
        selectedDay: 1,
        activePostId: "",
        selectedTrackingPostId: "",
        calendarView: "mes",
        showGeneratorPreview: false,
        editingField: null,
        editingDiagnosisKey: null,
        adminTab: "general",
        adminPayFilter: "Todos",
        adminUserStatusFilter: "Todos",
        adminTicketFilter: "Todos",
        adminTicketCatFilter: "Todas",
        adminRegPeriod: "mensual",
        adminSearch: "",
        accountMenuOpen: false,
        showFullMonthCal: false,
        showHeatmapView: false,
        copilotAdvancedOpen: false,
        expandedLineId: null,
        strategySubTab: "estrategia",
        toolsSubTab: "activos",
        adminSecSubTab: "plataforma",
        heatmapNet: "Instagram",
        selectedPeakSlot: "Jue|19:00"
      },
      adminData: {
        integrations: {
          googleClientId: DEFAULT_GOOGLE_CLIENT_ID,
          emailjsServiceId: "",
          emailjsTemplateId: "",
          emailjsPublicKey: "",
          fromEmail: "no-reply@planconect.com"
        },
        planPrices: { Gratis: 0, "Básico": 5, Pro: 10, Premium: 20 },
        paymentMethods: ["PayPhone (Tarjeta / App)"],
        payphoneConfig: { storeId: "", hasToken: false, taxPct: 0, enabled: true },
        whatsappConfig: { phoneId: "", wabaId: "", templateName: "recordatorio_publicacion", templateLang: "es", enabled: true, hasToken: false, hasCronSecret: false },
        instagramConfig: { appId: "", configId: "", hasSecret: false, enabled: true },
        smtpConfig: { host: "smtp.hostinger.com", port: 465, secure: "ssl", user: "", fromEmail: "no-reply@planconect.com", fromName: "PlanConect", enabled: true, hasPassword: false },
        cacEstimate: 0,
        churnHistory: [],
        accounts: [],
        registrationsByPeriod: {
          semanal: [],
          mensual: [],
          trimestral: []
        },
        plansConfig: {
          Gratis: { title: "Free", price: 0, ideas: 8, copys: 4, scripts: 2, tokens: 12000, networks: 1, active: true, sub: "Prueba la plataforma sin riesgo", features: ["12,000 tokens IA / mes", "1 plan y calendario mensual", "8 ideas · 4 copys IA", "Pruebas limitadas de creación", "1 red social"] },
          "Básico": { title: "Básico", price: 5, ideas: 20, copys: 12, scripts: 4, tokens: 45000, networks: 2, active: true, sub: "Ordena tus publicaciones cada mes", features: ["45,000 tokens IA / mes", "20 ideas · 12 copys · 4 guiones", "Hasta 2 redes sociales", "Mejores horarios de publicación", "Exportación PDF"] },
          Pro: { title: "Emprendedor", price: 10, ideas: 40, copys: 20, scripts: 8, tokens: 120000, networks: 3, active: true, sub: "El favorito para crecer cada mes", features: ["120,000 tokens IA / mes", "40 ideas · 20 copys · 8 guiones", "Hasta 3 redes sociales", "Pilares, competencia y tendencias", "Exportar PDF y Excel"] },
          Premium: { title: "Premium", price: 20, ideas: 80, copys: 40, scripts: 16, tokens: 300000, networks: 5, active: true, sub: "Publicación directa y WhatsApp automático", features: ["300,000 tokens IA / mes", "80 ideas · 40 copys · 16 guiones", "Subida de imagen + publicar en Instagram", "Recordatorios automáticos WhatsApp", "Hasta 5 redes y analíticas"] }
        },
        categories: [
          { id: "cat-1", name: "Salón de belleza", group: "Belleza", specialty: "Colorimetría, balayage, cortes y tratamientos capilares", active: true },
          { id: "cat-2", name: "Uñas acrílicas", group: "Belleza", specialty: "Manicure, acrílicas, soft gel y nail art", active: true },
          { id: "cat-3", name: "Barbería", group: "Belleza", specialty: "Cortes fade, perfilado de barba y cuidado masculino", active: true },
          { id: "cat-4", name: "Pestañas y cejas", group: "Belleza", specialty: "Extensiones pelo a pelo, lifting y laminado", active: true },
          { id: "cat-5", name: "Skincare y faciales", group: "Belleza", specialty: "Limpieza facial profunda, hidratación y dermaplaning", active: true },
          { id: "cat-6", name: "Maquillaje", group: "Belleza", specialty: "Maquillaje social, novias y editorial", active: true },
          { id: "cat-7", name: "Spa", group: "Belleza", specialty: "Masajes relajantes, aromaterapia y bienestar corporal", active: true },
          { id: "cat-8", name: "Otro emprendimiento", group: "General", specialty: "Emprendimientos locales con enfoque personalizado", active: true }
        ],
        contentPillars: [
          { id: "pil-1", name: "Educativo", desc: "Consejos de cuidado en casa, mitos y recomendaciones prácticas", active: true },
          { id: "pil-2", name: "Prueba social", desc: "Transformaciones antes y después, procesos reales y testimonios", active: true },
          { id: "pil-3", name: "Comercial", desc: "Promociones de temporada, cupos disponibles y citas por WhatsApp", active: true },
          { id: "pil-4", name: "Entretenimiento", desc: "Detrás de cámaras, tendencias virales y cercanía del equipo", active: true }
        ],
        payments: [],
        planChanges: [],
        aiControl: {
          killSwitch: false,
          monthlyBudgetUsd: 18,
          apiSpendMonthUsd: 0,
          systemInstructions: "Prioriza un lenguaje cercano, claro y enfocado en resultados visuales reales y reservas por WhatsApp para emprendimientos de belleza y servicios locales.",
          weeklyComparison: []
        },
        aiErrorLogs: [],
        platformInfo: {
          name: "PlanConect",
          tagline: "Plataforma web de contenido estratégico para emprendimientos de belleza",
          cityScope: "Ecuador",
          contactEmail: "soporte@planconect.com"
        },
        adminEmails: ["mariabarzola977@gmail.com", "planconectec@gmail.com", "soporte@planconect.com"],
        securityPolicy: {
          requireEmailCode: true,
          privacyHidePasswords: true,
          autoSuspendUnpaidDays: 7
        },
        activityLogs: [],
        coupons: [],
        seedTrends: [
          { id: "tr-1", niche: "Salón de belleza", tag: "Tendencia Estética · Audio viral", title: "\"No te hagas este servicio sin saber esto primero\"", action: "Gancho directo en los primeros 3 s resolviendo una duda real antes de mostrar el resultado.", active: true },
          { id: "tr-2", niche: "Uñas y estética", tag: "Tendencia Uñas", title: "\"¿Cuál elegirías para esta semana?\" (3 diseños en mano)", action: "Muestra 3 sets pastel con luz natural y pide que voten en comentarios.", active: true },
          { id: "tr-3", niche: "Pestañas", tag: "Tendencia Pestañas", title: "\"3 cosas que arruinan tu lifting en las primeras 24 h\"", action: "Lista rápida en pantalla mientras cepillas las pestañas paso a paso.", active: true },
          { id: "tr-4", niche: "Todos", tag: "Formato ASMR · 12 s", title: "Plano macro de textura, aplicación o brillo con transición al beat", action: "Graba 2 s sin música alta con subtítulos grandes y llamado a reservar por WhatsApp.", active: true }
        ],
        supportTickets: [],
        cancellationSurveys: []
      },
      activePlanId: "",
      plans: [],
      usage: { month: getCurrentYearMonthKey(), ideas: 0, copys: 0, scripts: 0, tokens: 0 }
    };
  }

  function resetNewUserWorkspace(userName = "", email = "") {
    const clean = defaultState();
    clean.adminData = state.adminData || clean.adminData;
    clean.ui.darkMode = !!(state.ui && state.ui.darkMode);
    clean.session.userName = userName || "";
    clean.session.email = email || "";
    clean.session.emailVerified = true;
    clean.session.loggedIn = true;
    clean.session.role = isAdminEmail(email) ? "admin" : "user";
    state = clean;
  }
  const DEMO_EMAILS = new Set([
    "camila@salonbrisa.ec",
    "valeria@spabruma.ec",
    "diego@costanorte.ec",
    "sofia@atelierunas.ec",
    "paula@esteticaaura.ec",
    "monica@lashesglow.ec",
    "daniela@nailsbella.ec"
  ]);
  const DEMO_PAYMENT_IDS = new Set(["PAY-1037", "PAY-1038", "PAY-1039", "PAY-1040", "PAY-1041"]);
  const DEMO_CHANGE_IDS = new Set(["CHG-300", "CHG-301", "CHG-302"]);
  const DEMO_TICKET_IDS = new Set(["TCK-203", "TCK-204"]);
  const DEMO_SURVEY_IDS = new Set(["CAN-09", "CAN-10", "CAN-11"]);

  function sanitizeLocationData(st) {
    if (!st || typeof st !== "object") return st;
    if (st.business) {
      if (/v[ií]a a la costa/i.test(st.business.location || "")) st.business.location = "";
      if (/v[ií]a a la costa/i.test(st.business.description || "")) {
        st.business.description = String(st.business.description).replace(/v[ií]a a la costa/gi, "tu zona");
      }
      if (!st.business.name || !st.business.type) {
        st.business.profileCompleted = false;
      } else if (st.business.profileCompleted === undefined) {
        st.business.profileCompleted = true;
      }
    }
    if (st.adminData && typeof st.adminData === "object") {
      const adm = st.adminData;
      if (Array.isArray(adm.accounts)) {
        const seenAccEmails = new Set();
        adm.accounts = adm.accounts.filter((a) => {
          const em = String(a?.email || "").trim().toLowerCase();
          if (!em || DEMO_EMAILS.has(em) || isAdminEmail(em) || seenAccEmails.has(em)) return false;
          seenAccEmails.add(em);
          if (!a.plan || a.plan === "Sin plan") a.plan = "Gratis";
          return true;
        });
      }
      if (Array.isArray(adm.adminEmails)) {
        const retired = new Set(["admin@planconect.ec", "maria@planconect.ec"]);
        adm.adminEmails = Array.from(new Set([
          ...ADMIN_EMAILS,
          ...adm.adminEmails.map((e) => String(e || "").trim().toLowerCase()).filter((e) => e && !retired.has(e))
        ]));
      } else {
        adm.adminEmails = [...ADMIN_EMAILS];
      }
      if (Array.isArray(adm.payments)) {
        adm.payments = adm.payments.filter((p) => !DEMO_PAYMENT_IDS.has(String(p?.id || "")));
      }
      if (Array.isArray(adm.planChanges)) {
        adm.planChanges = adm.planChanges.filter((c) => !DEMO_CHANGE_IDS.has(String(c?.id || "")));
      }
      if (Array.isArray(adm.supportTickets)) {
        adm.supportTickets = adm.supportTickets.filter((t) => !DEMO_TICKET_IDS.has(String(t?.id || "")));
      }
      if (Array.isArray(adm.cancellationSurveys)) {
        adm.cancellationSurveys = adm.cancellationSurveys.filter((s) => !DEMO_SURVEY_IDS.has(String(s?.id || "")));
      }
      if (Array.isArray(adm.aiErrorLogs)) {
        adm.aiErrorLogs = adm.aiErrorLogs.filter((e) => String(e?.id || "") !== "AIE-101");
      }
      if (Array.isArray(adm.coupons)) {
        adm.coupons = adm.coupons.filter((c) => !["cp-1", "cp-2"].includes(String(c?.id || "")));
      }
      if (adm.integrations && adm.integrations.fromEmail === "no-reply@planconnect.com") {
        adm.integrations.fromEmail = "no-reply@planconect.com";
      }
    }
    return st;
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return sanitizeLocationData(deepMergeDefaults(defaultState(), JSON.parse(raw)));
      }
      const legacy = localStorage.getItem("planconect_state_v1");
      if (legacy) {
        const prev = JSON.parse(legacy);
        const fresh = defaultState();
        if (prev.session) fresh.session = { ...fresh.session, ...prev.session };
        if (prev.business) fresh.business = { ...fresh.business, ...prev.business };
        if (prev.subscription) fresh.subscription = prev.subscription;
        if (prev.diagnosis) fresh.diagnosis = prev.diagnosis;
        if (prev.strategy) fresh.strategy = prev.strategy;
        if (prev.thematicLines) fresh.thematicLines = prev.thematicLines;
        return sanitizeLocationData(fresh);
      }
      return defaultState();
    } catch {
      return defaultState();
    }
  }

  function deepMergeDefaults(def, src) {
    if (!src || typeof src !== "object") return def;
    const out = Array.isArray(def) ? src : { ...def };
    if (!Array.isArray(def)) {
      for (const k of Object.keys(src)) {
        if (src[k] !== undefined) {
          if (def[k] && typeof def[k] === "object" && !Array.isArray(def[k]) && typeof src[k] === "object" && !Array.isArray(src[k])) {
            out[k] = deepMergeDefaults(def[k], src[k]);
          } else {
            out[k] = src[k];
          }
        }
      }
    }
    return out;
  }

  let state = loadLocalState();
  let currentRoute = getInitialRoute();
  let generatorPinnedInSession = false;

  let publicBioSlug = "";
  let publicBioLoadedData = null;

  function parseRouteFromHash(rawHash) {
    const clean = (rawHash || "").replace(/^#/, "");
    if (clean === "bio" || clean.startsWith("bio/")) {
      publicBioSlug = clean.startsWith("bio/") ? clean.slice(4) : "";
      return "bio";
    }
    return clean;
  }

  async function fetchPublicBioIfNeeded(slug) {
    if (!slug || !isPhpBackendHost()) return;
    try {
      const res = await fetch(`api/state.php?bio=${encodeURIComponent(slug)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.found && data.bio) {
        publicBioLoadedData = data.bio;
        if (currentRoute === "bio") render();
      }
    } catch {}
  }

  function getInitialRoute() {
    const hash = parseRouteFromHash(window.location.hash);
    if (hash && ROUTE_META[hash]) {
      if (ROUTE_META[hash].auth && !state.session.loggedIn) {
        return "login";
      }
      if (hash === "bio" && publicBioSlug) fetchPublicBioIfNeeded(publicBioSlug);
      return hash;
    }
    return state.session.loggedIn ? "panel" : "bienvenida";
  }

  let runtimeDbStatus = { checked: false, env: "local", connected: false, tablesReady: false, detail: "Sin verificar" };

  function isLocalApiHost() {
    return window.location.protocol.startsWith("http") &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  }

  function isPhpBackendHost() {
    return window.location.protocol.startsWith("http") && !isLocalApiHost();
  }

  async function checkDbHealth(reRender = false) {
    if (isLocalApiHost()) {
      runtimeDbStatus = { checked: true, env: "localhost", connected: true, tablesReady: true, detail: "Servidor local JSON (/api/state)" };
      if (reRender && currentRoute === "admin") render();
      return runtimeDbStatus;
    }
    if (!isPhpBackendHost()) {
      runtimeDbStatus = { checked: true, env: "file", connected: false, tablesReady: false, detail: "Archivo local (localStorage)" };
      return runtimeDbStatus;
    }
    try {
      const res = await fetch("api/health.php");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      runtimeDbStatus = {
        checked: true,
        env: "hostinger",
        connected: !!data.connected,
        tablesReady: !!data.tablesReady,
        detail: data.connected
          ? (data.tablesReady ? "MySQL conectado y tablas listas" : "MySQL conectado · falta importar database/schema.sql")
          : (data.error || "Falta crear api/config.php en Hostinger")
      };
    } catch (err) {
      runtimeDbStatus = { checked: true, env: "hostinger", connected: false, tablesReady: false, detail: "API PHP no disponible en este entorno" };
    }
    if (reRender && currentRoute === "admin") render();
    return runtimeDbStatus;
  }

  async function hydrateAccountFromBackend(email) {
    if (!isPhpBackendHost()) return false;
    try {
      const q = email ? `?email=${encodeURIComponent(email)}` : "";
      const res = await fetch(`api/state.php${q}`);
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || !data.connected) return false;
      if (data.found && data.state && data.state.business && email) {
        const currentLogged = state.session.loggedIn;
        const currentRole = state.session.role;
        const merged = sanitizeLocationData(deepMergeDefaults(defaultState(), data.state));
        merged.session.loggedIn = currentLogged;
        merged.session.role = currentRole;
        state = merged;
      }
      if (data.settings) {
        if (data.settings.plan_prices) state.adminData.planPrices = data.settings.plan_prices;
        if (data.settings.payment_methods) {
          state.adminData.paymentMethods = ["PayPhone (Tarjeta / App)"];
        }
        if (data.settings.payphone_config && typeof data.settings.payphone_config === "object") {
          state.adminData.payphoneConfig = { ...state.adminData.payphoneConfig, ...data.settings.payphone_config };
        }
        if (data.settings.whatsapp_config && typeof data.settings.whatsapp_config === "object") {
          state.adminData.whatsappConfig = { ...state.adminData.whatsappConfig, ...data.settings.whatsapp_config };
        }
        if (data.settings.instagram_config && typeof data.settings.instagram_config === "object") {
          state.adminData.instagramConfig = { ...state.adminData.instagramConfig, ...data.settings.instagram_config };
        }
        if (data.settings.smtp_config && typeof data.settings.smtp_config === "object") {
          state.adminData.smtpConfig = { ...state.adminData.smtpConfig, ...data.settings.smtp_config };
        }
        if (data.settings.ai_control && typeof data.settings.ai_control === "object") {
          state.adminData.aiControl = { ...state.adminData.aiControl, ...data.settings.ai_control };
        }
        if (data.settings.admin_config && typeof data.settings.admin_config === "object") {
          ["plansConfig", "categories", "contentPillars", "seedTrends", "coupons", "supportTickets", "validationFeedback", "activityLogs", "aiErrorLogs", "platformInfo", "securityPolicy", "adminEmails"].forEach((k) => {
            if (data.settings.admin_config[k] !== undefined) {
              state.adminData[k] = data.settings.admin_config[k];
            }
          });
        }
        // Asegurar límites de tokens y beneficios establecidos en planes sincronizados desde BD
        const defPlans = defaultState().adminData.plansConfig;
        if (state.adminData.plansConfig && typeof state.adminData.plansConfig === "object") {
          Object.keys(defPlans).forEach((pId) => {
            const curP = state.adminData.plansConfig[pId];
            if (!curP) {
              state.adminData.plansConfig[pId] = defPlans[pId];
            } else if (curP.tokens === undefined) {
              state.adminData.plansConfig[pId] = { ...defPlans[pId], ...curP, tokens: defPlans[pId].tokens, networks: defPlans[pId].networks, sub: defPlans[pId].sub, features: defPlans[pId].features };
            }
          });
        }
        if (data.settings.integrations) {
          const srvInt = data.settings.integrations;
          state.adminData.integrations = {
            ...state.adminData.integrations,
            ...srvInt,
            googleClientId: (srvInt.googleClientId || "").trim() || state.adminData.integrations.googleClientId || DEFAULT_GOOGLE_CLIENT_ID,
            fromEmail: (srvInt.fromEmail || "").trim() || state.adminData.integrations.fromEmail
          };
        }
      }
      if (data.adminData) {
        state.adminData = deepMergeDefaults(state.adminData, data.adminData);
      }
      if (data.subscriptionMeta) {
        state.session.subscriptionMeta = data.subscriptionMeta;
        if (data.subscriptionMeta.plan) state.subscription = data.subscriptionMeta.plan;
        if (data.subscriptionMeta.expiredNotice) {
          state.pendingExpiredNotice = data.subscriptionMeta.expiredNotice;
          state.ui.payphoneNotice = { type: "error", text: data.subscriptionMeta.expiredNotice };
        }
      }
      enforceLocalSubscriptionExpiry();
      sanitizeLocationData(state);
      if (!state.adminData.integrations.googleClientId) {
        state.adminData.integrations.googleClientId = DEFAULT_GOOGLE_CLIENT_ID;
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
      render();
      return true;
    } catch {
      return false;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    // Sync silently to localhost backend if running on localhost
    if (isLocalApiHost()) {
      fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      }).catch(() => {});
    } else if (isPhpBackendHost() && state.session && state.session.email && state.session.loggedIn) {
      fetch("api/state.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: state.session.email, state })
      }).catch(() => {});
    }
  }

  async function hydrateFromServerIfEmpty() {
    if (isPhpBackendHost()) {
      await checkDbHealth();
      await hydrateAccountFromBackend(state.session && state.session.loggedIn ? state.session.email : "");
      return;
    }
    if (!isLocalApiHost()) return;
    runtimeDbStatus = { checked: true, env: "localhost", connected: true, tablesReady: true, detail: "Servidor local JSON (/api/state)" };
    try {
      const hasLocal = !!localStorage.getItem(STORAGE_KEY);
      const res = await fetch("/api/state");
      if (!res.ok) return;
      const serverData = await res.json();
      if (serverData && serverData.business && !hasLocal && serverData.activePlanId !== "plan-oct-2026") {
        state = deepMergeDefaults(defaultState(), serverData);
        if (state.session.loggedIn) {
          currentRoute = getInitialRoute();
          if (ROUTE_META[currentRoute] && ROUTE_META[currentRoute].adminOnly && state.session.role !== "admin") {
            currentRoute = "panel";
          }
        }
        render();
      }
    } catch {}
  }

  function syncPlanTodayMetadata(plan) {
    if (!plan) return plan;
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const pYear = Number(plan.year || curYear);
    const pMonth = getMonthNumberFromLabel(plan.monthLabel || plan.shortMonth || "");
    if (pYear === curYear && pMonth === curMonth) {
      plan.todayDay = now.getDate();
    } else if (pYear < curYear || (pYear === curYear && pMonth < curMonth)) {
      plan.todayDay = Number(plan.daysInMonth || 31);
    } else {
      plan.todayDay = 1;
    }
    if (Array.isArray(plan.posts)) {
      plan.posts.forEach((p) => { p.isToday = Number(p.day) === Number(plan.todayDay); });
    }
    return plan;
  }

  function getActivePlan() {
    if (state.plans && state.plans.length) {
      return syncPlanTodayMetadata(state.plans.find((p) => p.id === state.activePlanId) || state.plans[0]);
    }
    return syncPlanTodayMetadata({
      id: "",
      name: "",
      monthLabel: "Diciembre 2026",
      shortMonth: "dic",
      year: 2026,
      startOffset: 1,
      daysInMonth: 31,
      todayDay: new Date().getDate(),
      networks: (state.business && state.business.networks) || ["Instagram"],
      status: "Sin configurar",
      posts: []
    });
  }

  function getUpcomingPostForPlan(plan) {
    const posts = (plan?.posts || []).slice().sort((a, b) => a.day - b.day);
    if (!posts.length) return null;
    const today = Number(plan?.todayDay || new Date().getDate());
    return posts.find((p) => p.day === today)
      || posts.find((p) => p.day > today && p.status !== "Publicada")
      || posts.find((p) => p.day > today)
      || posts.find((p) => p.status !== "Publicada")
      || posts[posts.length - 1];
  }

  function openPostInGenerator(post) {
    if (!post) return;
    state.ui.selectedDay = post.day;
    state.ui.activePostId = post.id;
    generatorPinnedInSession = true;
    saveState();
    navigate("generador");
  }

  function getWeekdayName(plan, day) {
    const names = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
    const idx = ((plan.startOffset || 0) + (day - 1)) % 7;
    return names[idx];
  }

  function getShortWeekday(name) {
    return (name || "").slice(0, 3);
  }

  function navigate(route, opts = {}) {
    if (!ROUTE_META[route]) route = "panel";
    if (ROUTE_META[route].auth && !state.session.loggedIn) {
      state.session.loggedIn = true;
    }
    if (ROUTE_META[route].adminOnly && state.session.role !== "admin") {
      showToast("Acceso restringido: solo para la administradora");
      route = "panel";
    }
    currentRoute = route;
    state.ui.editingField = null;
    state.ui.editingDiagnosisKey = null;
    if (!opts.skipHash) {
      window.location.hash = route;
    }
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  window.addEventListener("hashchange", () => {
    const hash = parseRouteFromHash(window.location.hash);
    if (!hash) {
      currentRoute = state.session.loggedIn ? "panel" : "bienvenida";
      render();
      return;
    }
    if (ROUTE_META[hash]) {
      if (ROUTE_META[hash].auth && !state.session.loggedIn) {
        currentRoute = "login";
      } else if (ROUTE_META[hash].adminOnly && state.session.role !== "admin") {
        showToast("Acceso restringido: solo para la administradora");
        currentRoute = "panel";
      } else {
        currentRoute = hash;
        if (hash === "bio" && publicBioSlug) fetchPublicBioIfNeeded(publicBioSlug);
      }
      render();
    }
  });

  function showToast(msg) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function openModal(title, bodyHtml, onMount) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
          <div class="modal-head">
            <h3>${escapeHtml(title)}</h3>
            <button type="button" class="icon-btn" id="modal-close" aria-label="Cerrar">×</button>
          </div>
          <div id="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
    document.getElementById("modal-close").onclick = closeModal;
    document.getElementById("modal-backdrop").onclick = (e) => {
      if (e.target.id === "modal-backdrop") closeModal();
    };
    if (typeof onMount === "function") onMount();
  }

  function closeModal() {
    document.getElementById("modal-root").innerHTML = "";
  }

  function copyToClipboard(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`${label || "Texto"} copiado al portapapeles`),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(`${label || "Texto"} copiado al portapapeles`);
  }

  function createStoreZipBytes(entries) {
    const encoder = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[i] = c >>> 0;
    }
    const calcCrc32 = (bytes) => {
      let crc = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
      return (crc ^ 0xFFFFFFFF) >>> 0;
    };

    const localParts = [];
    const cdParts = [];
    let offset = 0;

    entries.forEach((entry) => {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = typeof entry.data === "string" ? encoder.encode(entry.data) : entry.data;
      const crc = calcCrc32(dataBytes);

      const lh = new ArrayBuffer(30);
      const ldv = new DataView(lh);
      ldv.setUint32(0, 0x04034B50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true);
      ldv.setUint16(8, 0, true);
      ldv.setUint16(10, 0x6000, true);
      ldv.setUint16(12, 0x5999, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, dataBytes.length, true);
      ldv.setUint32(22, dataBytes.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      ldv.setUint16(28, 0, true);

      localParts.push(new Uint8Array(lh), nameBytes, dataBytes);

      const ch = new ArrayBuffer(46);
      const cdv = new DataView(ch);
      cdv.setUint32(0, 0x02014B50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint16(12, 0x6000, true);
      cdv.setUint16(14, 0x5999, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, dataBytes.length, true);
      cdv.setUint32(24, dataBytes.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);

      cdParts.push(new Uint8Array(ch), nameBytes);
      offset += 30 + nameBytes.length + dataBytes.length;
    });

    const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
    const eocd = new ArrayBuffer(22);
    const edv = new DataView(eocd);
    edv.setUint32(0, 0x06054B50, true);
    edv.setUint16(4, 0, true);
    edv.setUint16(6, 0, true);
    edv.setUint16(8, entries.length, true);
    edv.setUint16(10, entries.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);
    edv.setUint16(20, 0, true);

    const allParts = [...localParts, ...cdParts, new Uint8Array(eocd)];
    const totalLen = allParts.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    allParts.forEach((p) => { out.set(p, pos); pos += p.length; });
    return out;
  }

  function downloadExcelXlsx({ filename, sheetName = "PlanConect", title = "", subtitle = "", headers = [], rows = [], colWidths = [], centeredCols = [], statusCol = -1 }) {
    const colLetter = (idx) => {
      let n = idx + 1;
      let s = "";
      while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - 1) / 26);
      }
      return s;
    };
    const escXml = (v) => String(v ?? "")
      .replace(/\r\n?/g, "\n")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
    const safeSheet = String(sheetName || "PlanConect").replace(/[:\\/?*\[\]]/g, " ").trim().slice(0, 31) || "PlanConect";
    const numCols = Math.max(1, headers.length);
    const lastCol = colLetter(numCols - 1);
    const centerSet = new Set(centeredCols);

    const statusStyleFor = (val) => {
      const low = String(val || "").trim().toLowerCase();
      if (["publicada", "activo", "resuelto"].includes(low)) return 8;
      if (["programada", "en prueba", "en revisión"].includes(low)) return 9;
      if (["en preparación", "pendiente", "pendiente de pago", "abierto"].includes(low)) return 10;
      if (["idea", "suspendido", "inactivo"].includes(low)) return 11;
      return -1;
    };

    const makeCell = (colIdx, rowNum, val, styleIdx) => {
      const ref = `${colLetter(colIdx)}${rowNum}`;
      if (typeof val === "number" && Number.isFinite(val)) {
        return `<c r="${ref}" s="${styleIdx}" t="n"><v>${val}</v></c>`;
      }
      const txt = String(val ?? "");
      if (!txt) return `<c r="${ref}" s="${styleIdx}"/>`;
      return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escXml(txt)}</t></is></c>`;
    };

    const colsXml = `<cols>${headers.map((_, idx) => {
      const w = Number(colWidths[idx] || 20);
      return `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`;
    }).join("")}</cols>`;

    const sheetRows = [];
    // Row 1: Title banner
    sheetRows.push(`<row r="1" ht="28" customHeight="1">${headers.map((_, c) => makeCell(c, 1, c === 0 ? title : "", 1)).join("")}</row>`);
    // Row 2: Subtitle banner
    sheetRows.push(`<row r="2" ht="20" customHeight="1">${headers.map((_, c) => makeCell(c, 2, c === 0 ? subtitle : "", 2)).join("")}</row>`);
    // Row 3: Spacer
    sheetRows.push(`<row r="3" ht="8" customHeight="1"></row>`);
    // Row 4: Table headers
    sheetRows.push(`<row r="4" ht="26" customHeight="1">${headers.map((h, c) => makeCell(c, 4, h, 3)).join("")}</row>`);

    // Data rows starting at row 5
    rows.forEach((rowArr, rIdx) => {
      const excelRow = rIdx + 5;
      const isOdd = rIdx % 2 === 1;
      let maxLines = 1;
      const cellsXml = headers.map((_, cIdx) => {
        const val = rowArr[cIdx] ?? "";
        const stStatus = cIdx === statusCol ? statusStyleFor(val) : -1;
        const styleIdx = stStatus >= 0
          ? stStatus
          : (centerSet.has(cIdx) ? (isOdd ? 7 : 6) : (isOdd ? 5 : 4));
        const colW = Math.max(8, Number(colWidths[cIdx] || 20) - 2);
        const lines = String(val).split(/\r?\n/).reduce((acc, part) => acc + Math.max(1, Math.ceil(part.length / colW)), 0);
        if (lines > maxLines) maxLines = lines;
        return makeCell(cIdx, excelRow, val, styleIdx);
      }).join("");
      const rowHt = Math.max(24, Math.min(130, maxLines * 14.5 + 8));
      sheetRows.push(`<row r="${excelRow}" ht="${rowHt.toFixed(1)}" customHeight="1">${cellsXml}</row>`);
    });

    const lastRow = Math.max(4, rows.length + 4);
    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <dimension ref="A1:${lastCol}${lastRow}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${sheetRows.join("")}</sheetData>
  <autoFilter ref="A4:${lastCol}${lastRow}"/>
  <mergeCells count="2"><mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:${lastCol}2"/></mergeCells>
</worksheet>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF2D2636"/><name val="Segoe UI"/></font>
    <font><b/><sz val="14"/><color rgb="FF2B1A42"/><name val="Segoe UI"/></font>
    <font><i/><sz val="10"/><color rgb="FF6B5E78"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF1B7A4B"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF5C37BF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF9A6300"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FFA63B7B"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4EEFD"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF6F4CE0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF8FE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE7F7EE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEAE2FB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF3DB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFCEAF4"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFE2D9F3"/></left><right style="thin"><color rgb="FFE2D9F3"/></right><top style="thin"><color rgb="FFE2D9F3"/></top><bottom style="thin"><color rgb="FFE2D9F3"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FF5C3DC4"/></left><right style="thin"><color rgb="FF5C3DC4"/></right><top style="thin"><color rgb="FF5C3DC4"/></top><bottom style="thin"><color rgb="FF5C3DC4"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="12">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escXml(safeSheet)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

    const zipBytes = createStoreZipBytes([
      { name: "[Content_Types].xml", data: contentTypesXml },
      { name: "_rels/.rels", data: rootRelsXml },
      { name: "xl/_rels/workbook.xml.rels", data: wbRelsXml },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/styles.xml", data: stylesXml },
      { name: "xl/worksheets/sheet1.xml", data: sheetXml }
    ]);

    const blob = new Blob([zipBytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function downloadPlanCSV(plan) {
    if (state.session?.role !== "admin" && !["Pro", "Premium"].includes(state.subscription)) {
      promptPlanUpgrade("La exportación a Excel (.xlsx) está disponible desde el plan Emprendedor o Premium.");
      return;
    }
    const header = ["Día", "Fecha", "Publicación", "Formato", "Red social", "Línea temática", "Objetivo", "Estado", "Título / Gancho", "Copy", "CTA", "Hashtags", "Alcance", "Interacciones", "Visualizaciones", "Nuevos seguidores"];
    const toNumOrBlank = (val) => (val === "" || val === null || val === undefined) ? "" : (Number.isFinite(Number(val)) ? Number(val) : String(val));
    const rows = plan.posts
      .slice()
      .sort((a, b) => a.day - b.day)
      .map((p) => [
        p.weekday || getWeekdayName(plan, p.day),
        `${p.day} ${plan.shortMonth} ${plan.year}`,
        p.title || "",
        p.format || "",
        p.network || "",
        p.line || "",
        p.objective || "",
        getPostWorkflowStatus(p).label,
        p.content?.titulo || "",
        p.content?.copy || "",
        p.content?.cta || "",
        p.content?.hashtags || "",
        toNumOrBlank(p.metrics?.reach),
        toNumOrBlank(p.metrics?.interactions),
        toNumOrBlank(p.metrics?.views),
        toNumOrBlank(p.metrics?.newFollowers)
      ]);

    const fileBase = `${(plan.name || "calendario_planconect").toLowerCase().replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "")}.xlsx`;
    downloadExcelXlsx({
      filename: fileBase,
      sheetName: plan.monthLabel || "Calendario",
      title: `PlanConect · ${state.business?.name || "Calendario Editorial"}`,
      subtitle: `${plan.name || "Plan mensual"} · ${rows.length} publicaciones programadas · Plan ${displayPlanName(state.subscription)}`,
      headers: header,
      rows,
      colWidths: [13, 14, 28, 12, 13, 24, 24, 15, 28, 44, 30, 30, 12, 14, 15, 17],
      centeredCols: [0, 1, 3, 4, 7, 12, 13, 14, 15],
      statusCol: 7
    });
    showToast(`Excel (.xlsx) organizado de "${plan.name}" descargado`);
  }

  function exportPlanPDF(plan) {
    if (state.session?.role !== "admin" && (!state.subscription || state.subscription === "Gratis")) {
      promptPlanUpgrade("La exportación en PDF está disponible desde el plan Básico ($5/mes).");
      return;
    }
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) {
      window.print();
      return;
    }
    const postsHtml = plan.posts
      .slice()
      .sort((a, b) => a.day - b.day)
      .map((p) => `
        <tr>
          <td>${p.day} ${escapeHtml(plan.shortMonth)}</td>
          <td><b>${escapeHtml(p.title)}</b><br><small>${escapeHtml(p.content?.titulo || "")}</small></td>
          <td>${escapeHtml(p.format)} · ${escapeHtml(p.network)}</td>
          <td>${escapeHtml(p.line)}</td>
          <td>${escapeHtml(p.status)}</td>
          <td>${escapeHtml(p.content?.copy || "")}</td>
        </tr>
      `).join("");
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(plan.name)}</title>
      <style>
        body{font-family:system-ui,-apple-system,sans-serif;color:#39323B;padding:32px;line-height:1.45}
        h1{margin:0 0 6px;color:#7D6689}
        p{color:#5C5260;margin:0 0 20px}
        table{width:100%;border-collapse:collapse;font-size:13px}
        th,td{border:1px solid #E6DDE8;padding:10px;text-align:left;vertical-align:top}
        th{background:#F5EDE7;text-transform:uppercase;font-size:11px}
      </style></head><body>
      <h1>${escapeHtml(plan.name)} — ${escapeHtml(state.business.name)}</h1>
      <p>${escapeHtml(state.business.type)} · ${escapeHtml(state.business.location)} · Redes: ${escapeHtml(plan.networks.join(", "))}</p>
      <table><thead><tr><th>Fecha</th><th>Publicación</th><th>Formato / Red</th><th>Línea</th><th>Estado</th><th>Copy</th></tr></thead><tbody>${postsHtml}</tbody></table>
      <script>window.onload=function(){window.print();};</script>
      </body></html>`);
    win.document.close();
  }

  function regenerateDiagnosisFromBusiness() {
    const b = state.business;
    const np = getNicheProfile(b.type || "Salón de belleza", b);
    const servicesList = b.services ? b.services : np.servicesText;
    const netText = b.networks.length ? b.networks.join(", ") : "Instagram y WhatsApp";
    const typeLabel = getActiveBusinessTypeLabel(b) || np.label;
    state.diagnosis.caracteristicas = [
      `${typeLabel} con atención cercana`,
      `Servicios: ${servicesList}`,
      b.location ? `Ubicado en ${b.location}` : `Atención personalizada de ${typeLabel.toLowerCase()}`
    ];
    state.diagnosis.publico = [
      b.audience || np.audienceText,
      `Interesados en ${typeLabel.toLowerCase()}`,
      `Buscan reservar por ${b.bookingChannel || "WhatsApp"}`
    ];
    state.diagnosis.necesidades = [
      "Mostrar resultados reales",
      "Dar confianza antes de reservar",
      `Mantener presencia constante en ${netText}`
    ];
    state.diagnosis.diferenciadores = [
      `Tono ${b.tones.join(" y ").toLowerCase() || "cercano"} en cada interacción`,
      `Especialidad en ${np.label.toLowerCase()}`,
      `Canal ágil de reservas por ${b.bookingChannel || "WhatsApp"}`
    ];
    state.diagnosis.oportunidades = [
      np.recommendations[0]?.what || "Transformaciones antes y después",
      np.recommendations[1]?.what || "Consejos prácticos de cuidado en casa",
      "Testimonios de clientes satisfechos"
    ];
  }

  function applyNicheToWorkspace(overwriteDefaults = true) {
    const b = state.business;
    const np = getNicheProfile(b.type || "Salón de belleza", b);
    if (overwriteDefaults || !b.services) b.services = np.servicesText;
    if (overwriteDefaults || !b.audience) b.audience = np.audienceText;
    if (!b.description) b.description = `${np.label} enfocado en ${np.servicesText.toLowerCase()}.`;
    b.servicesCatalog = np.servicesCatalog.map((s) => ({ ...s }));
    state.thematicLines = np.lines.map((l) => ({
      ...l,
      formats: [...l.formats],
      ideas: [...l.ideas]
    }));
    state.strategy.objetivos = [
      b.monthlyGoal || "Aumentar reservas cada semana",
      `Convertir vistas de ${np.label.toLowerCase()} en citas por ${b.bookingChannel || "WhatsApp"}`,
      `Posicionar a ${b.name || "tu marca"} frente a tu público ideal`
    ];
    state.strategy.estrategias = [
      np.recommendations[0]?.what || `Publicar transformaciones de ${np.label.toLowerCase()}`,
      `Invitar a reservar por ${b.bookingChannel || "WhatsApp"} en cada publicación`,
      np.recommendations[1]?.what || "Alternar consejos en casa con testimonios reales"
    ];
    const baseAssets = np.lines.slice(0, 4).map((l, idx) => ({
      id: `ast-${np.label.toLowerCase().replace(/[^a-z0-9]/g, "")}-${idx + 1}`,
      service: l.title,
      stage: l.pilar === "Prueba social" ? "Antes y Después" : l.pilar === "Educativo" ? "Proceso y tips" : "Promoción directa",
      title: l.example || l.ideas?.[0] || l.title,
      img: getBeautyImageForPost({ title: `${l.example || ""} ${l.title}`, line: l.title, day: idx + 1 }, b, idx)
    }));
    const svcAssets = (b.servicesCatalog || []).slice(0, 2).map((sv, idx) => ({
      id: `ast-svc-${idx + 1}`,
      service: sv.name,
      stage: "Servicio estrella",
      title: `${sv.name} (${sv.price})`,
      img: getBeautyImageForPost({ title: sv.name, line: "Servicios", day: idx + 10 }, b, idx + 4)
    }));
    const ecEventsNow = getEcuadorSeasonalForMonth(getMonthNumberFromLabel(state.plans?.[0]?.monthLabel || ""), b);
    const seasonalAsset = ecEventsNow[0] ? [{
      id: `ast-ec-${ecEventsNow[0].id}`,
      service: "Temporada Ecuador",
      stage: ecEventsNow[0].dates,
      title: ecEventsNow[0].name,
      img: ecEventsNow[0].img
    }] : [];
    state.assetsBank = [...baseAssets, ...svcAssets, ...seasonalAsset];
    if (!state.plans || !state.plans.length) {
      const firstPlan = createMonthlyPlanSkeleton(b);
      state.plans = [firstPlan];
      state.activePlanId = firstPlan.id;
    }
    regenerateDiagnosisFromBusiness();
    buildCalendarFromLines(getActivePlan());
  }

  function buildCalendarFromLines(targetPlan, opts = {}) {
    const plan = targetPlan || getActivePlan();
    const np = getNicheProfile(state.business.type, state.business);
    const activeLines = state.thematicLines.filter((l) => l.active);
    const linesPool = activeLines.length ? activeLines : state.thematicLines;
    const networks = state.business.networks.filter((n) => n !== "WhatsApp Business");
    const netPool = networks.length ? networks : ["Instagram"];
    const perWeek = Number(state.business.postsPerWeek || 2);

    if (opts.fresh) {
      plan.regenSeed = (plan.regenSeed || 0) + 1;
    }
    const seedOffset = plan.regenSeed || 0;

    const targetWeekdays = perWeek === 2 ? [0, 3] : perWeek === 3 ? [0, 2, 4] : [0, 2, 4, 5];
    const daySlots = [];
    for (let d = 1; d <= plan.daysInMonth; d++) {
      const wdIdx = ((plan.startOffset || 0) + (d - 1)) % 7;
      if (d < (plan.todayDay || 0) && d <= 2) {
        if (!daySlots.includes(d)) daySlots.push(d);
      } else if (targetWeekdays.includes(wdIdx)) {
        daySlots.push(d);
      }
    }

    const prevByDay = {};
    plan.posts.forEach((p) => { prevByDay[p.day] = p; });

    const monthNum = getMonthNumberFromLabel(plan.monthLabel);
    const ecSeasonal = getEcuadorSeasonalForMonth(monthNum, state.business);
    const mktTrends = getMarketSocialTrends(state.business);
    const formatCycle = ["Reel", "Carrusel", "Historia", "Foto"];
    const usedTitles = new Set((opts.avoidTitles || []).map((t) => String(t).trim().toLowerCase()));
    const lineCounters = {};
    let trendCursor = (seedOffset * 4) % mktTrends.length;

    const generated = daySlots
      .filter((d) => d <= plan.daysInMonth)
      .map((day, idx) => {
        const line = linesPool[(idx + seedOffset) % linesPool.length];
        const fmt = formatCycle[idx % formatCycle.length];
        const isSeasonSlot = ecSeasonal.length && (idx === 1 || (daySlots.length > 5 && idx === daySlots.length - 2));
        const seasonEv = isSeasonSlot ? ecSeasonal[(idx === 1 ? 0 : 1) % ecSeasonal.length] : null;

        let trendEv = null;
        if (!seasonEv && (idx % 2 === 0 || opts.fresh)) {
          for (let t = 0; t < mktTrends.length; t++) {
            const cand = mktTrends[(trendCursor + t) % mktTrends.length];
            const candShort = (cand.title.length > 44 ? cand.title.slice(0, 41) + "..." : cand.title).toLowerCase();
            if (!usedTitles.has(candShort) && !usedTitles.has(cand.title.toLowerCase())) {
              trendEv = cand;
              trendCursor = (trendCursor + t + 1) % mktTrends.length;
              break;
            }
          }
        }

        const lId = line.id || line.title;
        lineCounters[lId] = (lineCounters[lId] || 0);
        const lineIdeas = Array.isArray(line.ideas) && line.ideas.length ? line.ideas : [line.example || line.title];
        let pickedLineIdea = lineIdeas[(lineCounters[lId] + seedOffset) % lineIdeas.length];
        for (let k = 0; k < lineIdeas.length; k++) {
          const cand = lineIdeas[(lineCounters[lId] + seedOffset + k) % lineIdeas.length];
          const candShort = (cand.length > 44 ? cand.slice(0, 41) + "..." : cand).toLowerCase();
          if (!usedTitles.has(candShort)) {
            pickedLineIdea = cand;
            break;
          }
        }
        lineCounters[lId] += 1;

        const network = seasonEv
          ? (netPool.includes(seasonEv.network) ? seasonEv.network : netPool[0])
          : trendEv
            ? (netPool.includes(trendEv.network) ? trendEv.network : netPool[0])
            : netPool[idx % netPool.length];
        const rawIdeaTitle = seasonEv ? seasonEv.ideaTitle : trendEv ? trendEv.title : pickedLineIdea;
        const shortTitle = rawIdeaTitle.length > 44 ? rawIdeaTitle.slice(0, 41) + "..." : rawIdeaTitle;
        usedTitles.add(shortTitle.toLowerCase());
        usedTitles.add(rawIdeaTitle.toLowerCase());

        const old = prevByDay[day];
        const weekday = getWeekdayName(plan, day);
        const scriptSample = np.scripts[(idx + seedOffset) % np.scripts.length] || np.scripts[0];
        const cleanTags = seasonEv
          ? `${seasonEv.hashtags} #${(state.business.location || "Ecuador").replace(/\s+/g, "")}`
          : [...np.hashtags.slice(0, 3), `#${(state.business.location || "Ecuador").replace(/\s+/g, "")}`].join(" ");

        return {
          id: old && !opts.fresh ? old.id : `p_${plan.id}_${day}_${seedOffset}`,
          day,
          weekday,
          title: shortTitle,
          format: fmt,
          network,
          line: seasonEv ? seasonEv.name : trendEv ? "Tendencia 2026" : line.title,
          seasonTag: seasonEv ? seasonEv.badge : "",
          trendTag: trendEv ? trendEv.tag : "",
          objective: seasonEv ? "Aprovechar temporada Ecuador" : trendEv ? "Alcance con tendencia actual" : (line.pilar === "Comercial" ? "Aumentar reservas" : line.pilar === "Educativo" ? "Educar a la audiencia" : "Generar confianza"),
          status: (plan.todayDay && day < plan.todayDay) ? "Publicada" : (old && !opts.fresh ? old.status : "Programada"),
          isToday: day === plan.todayDay,
          metricsRegistered: old ? old.metricsRegistered : false,
          metrics: old ? old.metrics : { reach: "", interactions: "", views: "", newFollowers: "" },
          content: {
            idea: seasonEv ? `${seasonEv.name}: ${seasonEv.angle}` : trendEv ? `${trendEv.title} — ${trendEv.action}` : rawIdeaTitle,
            titulo: seasonEv ? seasonEv.hookResolved : trendEv ? trendEv.title : (np.hooks[(idx + seedOffset) % np.hooks.length] || `${line.title}: ${rawIdeaTitle}`),
            copy: seasonEv
              ? `${seasonEv.hookResolved}. ${seasonEv.angle}. Reserva tu horario en ${state.business.name} por ${state.business.bookingChannel || "WhatsApp"}.`
              : trendEv
                ? `${trendEv.title} ✨ ${trendEv.action} Escríbenos por ${state.business.bookingChannel || "WhatsApp"}.`
                : `En ${state.business.name} (${np.label} en ${state.business.location}) te mostramos: ${rawIdeaTitle}. Escríbenos por ${state.business.bookingChannel || "WhatsApp"} para reservar.`,
            cta: `Escríbenos por ${state.business.bookingChannel || "WhatsApp"} y separa tu cita.`,
            guion: seasonEv
              ? [
                  `Escena 1 (0–3 s): Gancho de temporada — "${seasonEv.hookResolved}"`,
                  `Escena 2 (3–12 s): ${seasonEv.angle} mostrando tus resultados reales`,
                  `Escena 3 (12–18 s): Invitación urgente a separar cupo por ${state.business.bookingChannel || "WhatsApp"}`
                ]
              : [
                  scriptSample[0] || `Escena 1 (0–3 s): Gancho visual sobre "${rawIdeaTitle}"`,
                  scriptSample[1] || `Escena 2 (3–10 s): Proceso real de ${np.label.toLowerCase()} en ${state.business.name}`,
                  scriptSample[2] || `Escena 3 (10–15 s): Resultado final e invitación a reservar`
                ],
            hashtags: cleanTags
          }
        };
      });

    plan.posts = generated;
    plan.networks = netPool;
    syncPlanTodayMetadata(plan);
    const upPost = getUpcomingPostForPlan(plan);
    state.ui.selectedDay = upPost?.day || generated[0]?.day || 1;
    state.ui.activePostId = upPost?.id || generated[0]?.id || null;
    saveState();
  }

  function renderThemeButton(extraClass = "") {
    const isDark = !!state.ui.darkMode;
    return `<button type="button" class="theme-btn ${extraClass}" data-toggle-theme aria-label="Cambiar tema">${isDark ? "☀️ Modo claro" : "🌙 Modo oscuro"}</button>`;
  }

  function renderSidebar() {
    const b = state.business;
    const isAdmin = state.session.role === "admin";
    const isDark = !!state.ui.darkMode;
    const popOpen = !!state.ui.accountMenuOpen;
    const activeParent =
      ["estrategia", "diagnostico", "lineas"].includes(currentRoute) ? "estrategia" :
      ["herramientas", "activos", "seguimiento", "historial"].includes(currentRoute) ? "herramientas" :
      currentRoute;
    const adminSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
    const navIcons = {
      panel: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>`,
      estrategia: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v3M21 12h-3"/></svg>`,
      calendario: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
      generador: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>`,
      herramientas: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6"/></svg>`,
      "mi-negocio": `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      planes: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`
    };
    const inAdminMode = isAdmin && currentRoute === "admin";
    let admTab = state.ui.adminTab || "general";
    if (admTab === "pagos" || admTab === "financiero") admTab = "planes";
    if (admTab === "negocios" || admTab === "cambios") admTab = "usuarios";
    if (admTab === "config") admTab = "seguridad";

    const adminNavItems = [
      { id: "general", icon: "📊", label: "Inicio" },
      { id: "usuarios", icon: "👥", label: "Usuarios" },
      { id: "planes", icon: "💳", label: "Planes y suscripciones" },
      { id: "contenido", icon: "🗂️", label: "Contenido y categorías" },
      { id: "ia", icon: "🤖", label: "Inteligencia artificial" },
      { id: "soporte", icon: "💬", label: "Soporte" },
      { id: "seguridad", icon: "🔐", label: "Seguridad y privacidad" }
    ];

    const lotusSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20c4.5 0 7.5-3 7.5-7-2.5 0-4.8 1-7.5 3.5C9.3 14 7 13 4.5 13c0 4 3 7 7.5 7z"/><path d="M12 16.5c2.2-2.8 3-6.5 0-11-3 4.5-2.2 8.2 0 11z"/></svg>`;
    const gearSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
    return `
      <aside class="side">
        <div>
          <div class="brand-row" data-nav="${inAdminMode ? "admin" : "panel"}">
            <span class="brand-emblem">${lotusSvg}</span>
            <span class="brand">${inAdminMode ? "PLANConect" : "PlanConect"}</span>
          </div>
          ${inAdminMode ? `
            <div class="side-role-sep">
              <span>PLANConect | ADMIN</span>
              <span class="badge-admin" style="margin:0">Control</span>
            </div>
          ` : `
            <div class="sub">Tu estudio de marketing digital</div>
          `}
        </div>
        <nav>
          ${inAdminMode ? `
            ${adminNavItems.map((item) => `
              <a href="#admin" class="${admTab === item.id ? "on" : ""}" data-adm-nav="${item.id}"><span>${item.icon}</span><span>${escapeHtml(item.label)}</span></a>
            `).join("")}
            <div class="side-switch-link">
              <a href="#panel" data-nav="panel"><span>🌸</span><span>Vista emprendedora</span></a>
            </div>
          ` : `
            ${NAV_ITEMS.map((item) => `
              <a href="#${item.id}" class="${activeParent === item.id ? "on" : ""}" data-nav="${item.id}">${navIcons[item.id] || ""}<span>${escapeHtml(item.label)}</span></a>
            `).join("")}
            ${isAdmin ? `
              <div class="side-switch-link">
                <a href="#admin" data-nav="admin">${adminSvg}<span>Administración</span> <span class="badge-admin">Admin</span></a>
              </div>
            ` : ""}
          `}
        </nav>
        <div class="biz-account-wrap">
          ${popOpen ? `
            <div class="account-popover" role="menu" aria-label="Menú de cuenta">
              ${inAdminMode ? `
                <button type="button" class="account-pop-item" data-nav="panel">
                  <span class="account-pop-ico">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
                  </span>
                  <span class="account-pop-label">Ver app como salón</span>
                </button>
              ` : ""}
              <button type="button" class="account-pop-item" data-nav="mi-negocio">
                <span class="account-pop-ico">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
                </span>
                <span class="account-pop-label">Mi perfil</span>
              </button>
              <button type="button" class="account-pop-item" data-nav="planes">
                <span class="account-pop-ico">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </span>
                <span class="account-pop-label">Mi Plan</span>
                <span class="account-pop-pill">${escapeHtml(displayPlanName(state.subscription))}</span>
              </button>
              <button type="button" class="account-pop-item" data-toggle-theme>
                <span class="account-pop-ico">
                  ${isDark
                    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`
                    : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`
                  }
                </span>
                <span class="account-pop-label">${isDark ? "Modo claro" : "Modo oscuro"}</span>
              </button>
              ${isAdmin && !inAdminMode ? `
                <button type="button" class="account-pop-item" data-nav="admin">
                  <span class="account-pop-ico">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  </span>
                  <span class="account-pop-label">Administración</span>
                </button>
              ` : ""}
              <div class="account-pop-sep"></div>
              <button type="button" class="account-pop-item danger" id="btn-logout">
                <span class="account-pop-ico danger">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                </span>
                <span class="account-pop-label">Cerrar sesión</span>
              </button>
            </div>
          ` : ""}
          <button type="button" class="biz-profile-trigger" id="btn-account-menu" aria-expanded="${popOpen ? "true" : "false"}" title="Opciones de cuenta y negocio">
            <span class="biz-profile-main">
              <span class="biz-logo">${renderLogoContent(isAdmin ? state.session.userName : (b.name || state.session.userName))}</span>
              <span class="biz-profile-meta">
                <b>${escapeHtml(isAdmin ? `${state.session.userName} (Admin)` : (b.name || state.session.userName || "Tu negocio"))}</b>
                <span>${state.subscription ? `Plan ${escapeHtml(displayPlanName(state.subscription))}` : "Sin plan elegido"}</span>
              </span>
            </span>
            <span class="biz-gear" aria-hidden="true">${gearSvg}</span>
          </button>
        </div>
      </aside>
    `;
  }

  // ==================== SCREEN RENDERERS ====================

  let welcomeInspoFilter = "Todas";

  function renderBienvenida() {
    const plansCatalog = getPlansCatalog();
    const checkSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
    const lotusSvg = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20c4.5 0 7.5-3 7.5-7-2.5 0-4.8 1-7.5 3.5C9.3 14 7 13 4.5 13c0 4 3 7 7.5 7z"/><path d="M12 16.5c2.2-2.8 3-6.5 0-11-3 4.5-2.2 8.2 0 11z"/></svg>`;

    return `
      <div class="welcome-v3">
        <div class="w3-wrap">
          <header class="w3-nav">
            <div class="w3-brand-wrap" data-nav="bienvenida">
              <div class="w3-brand-emblem">${lotusSvg}</div>
              <div class="w3-brand-txt">
                <b>PlanConect</b>
                <span>Planifica · Crea · Conecta</span>
              </div>
            </div>
            <nav class="w3-nav-links" aria-label="Navegación principal">
              <button type="button" class="w3-nav-link on" data-w-scroll="w-hero">Inicio</button>
              <button type="button" class="w3-nav-link" data-w-scroll="w-features">Funcionalidades</button>
              <button type="button" class="w3-nav-link" data-w-scroll="w-steps">Cómo funciona</button>
              <button type="button" class="w3-nav-link" data-w-scroll="w-plans">Plan</button>
            </nav>
            <div class="w-nav-acts">
              ${renderThemeButton("")}
              <button class="cta ghost sm" type="button" data-nav="login">Iniciar sesión</button>
              <button class="cta sm" type="button" data-nav="registro">Crear cuenta →</button>
            </div>
          </header>

          <section class="w3-hero" id="w-hero">
            <div class="w3-copy">
              <h1>Crea, planifica y haz crecer tu negocio</h1>
              <p class="lead">PlanConect te ayuda a generar ideas, organizar tu contenido y atraer más clientes con estrategias diseñadas para tu emprendimiento.</p>
              <div class="w-ctas">
                <button class="w3-cta-primary" type="button" data-nav="registro">Comienza gratis →</button>
                <button class="w3-cta-ghost" type="button" data-w-scroll="w-features">▷ Conoce más</button>
              </div>
              <div style="display:flex;align-items:center;gap:12px;margin-top:2px;flex-wrap:wrap">
                ${renderSocialIcons(["Instagram", "TikTok", "Facebook", "WhatsApp Business"], 22)}
                <span class="hint">Todo conectado en un solo lugar</span>
              </div>
            </div>

            <div class="w3-stage">
              <div class="w3-stage-glow"></div>

              <div class="w3-float-card w3-fc-tl">
                <div class="w3-float-ico">✨</div>
                <b>Ideas con IA</b>
                <span>por especialidad</span>
              </div>
              <div class="w3-float-card w3-fc-bl">
                <div class="w3-float-ico">📅</div>
                <b>Calendario</b>
                <span>inteligente</span>
              </div>
              <div class="w3-float-card w3-fc-tr">
                <div class="w3-float-ico">🖼️</div>
                <b>Banco con</b>
                <span>tus fotos reales</span>
              </div>
              <div class="w3-float-card w3-fc-br">
                <div class="w3-float-ico">⏰</div>
                <b>Horarios</b>
                <span>óptimos de publicación</span>
              </div>

              <div class="w3-laptop">
                <div class="w3-lid">
                  <div class="w3-screen">
                    <div class="w3-scr-side">
                      <div class="w3-scr-brand">${lotusSvg}<span>PlanConect</span></div>
                      <div class="w3-scr-nav">
                        <span class="on">Inicio</span>
                        <span>Mi perfil</span>
                        <span>Calendario</span>
                        <span>Crear publicación</span>
                        <span>Herramientas</span>
                        <span>Mi Plan</span>
                      </div>
                      <div class="w3-scr-foot">Tu negocio crece con PlanConect ♡</div>
                    </div>
                    <div class="w3-scr-main">
                      <div>
                        <b style="font-size:15px;color:#2B1A42;display:block">¡Hola! 👋</b>
                        <span style="font-size:10.5px;color:#6E617C">Aquí tienes tu plan de contenido para esta semana ✨</span>
                      </div>
                      <div class="w3-scr-kpis">
                        <div class="w3-scr-kpi"><b>7</b><span>Publicaciones</span></div>
                        <div class="w3-scr-kpi"><b>+120%</b><span>Alcance</span></div>
                        <div class="w3-scr-kpi"><b>1.2K</b><span>Clientes</span></div>
                      </div>
                      <div class="w3-scr-cal">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                          <b style="font-size:11px;color:#2B1A42">Tu calendario visual</b>
                          <span style="font-size:9.5px;color:#6F4CE0;font-weight:700">Ver calendario →</span>
                        </div>
                        <div class="w3-scr-days">
                          <div class="w3-scr-day"><b>Lun 8</b><span class="w3-scr-tag">Educativo</span><img src="assets/salon.jpg" alt="Ejemplo 1"></div>
                          <div class="w3-scr-day"><b>Mar 9</b><span class="w3-scr-tag pk">Proceso</span><img src="assets/barber-fade.jpg" alt="Ejemplo 2"></div>
                          <div class="w3-scr-day"><b>Mié 10</b><span class="w3-scr-tag bl">Oferta</span><img src="assets/nails.jpg" alt="Ejemplo 3"></div>
                          <div class="w3-scr-day"><b>Jue 11</b><span class="w3-scr-tag">Tendencia</span><img src="assets/makeup.jpg" alt="Ejemplo 4"></div>
                          <div class="w3-scr-day"><b>Vie 12</b><span class="w3-scr-tag pk">Testimonio</span><img src="assets/spa.jpg" alt="Ejemplo 5"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="w3-base"></div>
              </div>
            </div>
          </section>

          <section class="w3-strip-row">
            <div class="w3-strip">
              <div class="w3-strip-item"><span class="w3-strip-ico">⚡</span><span>Ahorra tiempo con herramientas inteligentes</span></div>
              <div class="w3-strip-item"><span class="w3-strip-ico">💎</span><span>Mejora tu estrategia de contenido</span></div>
              <div class="w3-strip-item"><span class="w3-strip-ico">👥</span><span>Atrae más clientes reales</span></div>
              <div class="w3-strip-item"><span class="w3-strip-ico">📈</span><span>Haz crecer tu negocio</span></div>
            </div>
          </section>

          <section id="w-features">
            <div class="w-sec-head">
              <div>
                <h2>Inspiración visual adaptada a tu rubro</h2>
                <p class="lead" style="margin:6px 0 0">Personaliza tu perfil para cualquier emprendimiento de servicios o productos visuales.</p>
              </div>
            </div>
            <div class="w3-gallery">
              <article class="w3-gal-card">
                <img src="assets/salon.jpg" alt="Estudio creativo">
                <div class="w3-gal-cap"><span>Estudios y Salones</span><span class="chip reel">Reel</span></div>
              </article>
              <article class="w3-gal-card">
                <img src="assets/barber-fade.jpg" alt="Barberías modernas">
                <div class="w3-gal-cap"><span>Barberías</span><span class="chip car">Antes/Después</span></div>
              </article>
              <article class="w3-gal-card">
                <img src="assets/nails.jpg" alt="Cuidado y diseño">
                <div class="w3-gal-cap"><span>Cuidado y Diseño</span><span class="chip his">Carrusel</span></div>
              </article>
              <article class="w3-gal-card">
                <img src="assets/spa.jpg" alt="Bienestar y servicios">
                <div class="w3-gal-cap"><span>Bienestar y Spa</span><span class="chip reel">Guion 15 s</span></div>
              </article>
            </div>
          </section>

          <section id="w-steps">
            <div class="w-sec-head">
              <div>
                <h2>Cómo funciona en 3 pasos</h2>
              </div>
            </div>
            <div class="w2-steps-band">
              <article class="w2-step-card">
                <div class="w2-step-num">1</div>
                <h3 style="margin:2px 0 0;font-size:18px">Edita tu perfil</h3>
                <p class="lead" style="font-size:14px">Indica tu especialidad, servicios y cómo reservas citas para conocer tu marca.</p>
              </article>
              <article class="w2-step-card">
                <div class="w2-step-num">2</div>
                <h3 style="margin:2px 0 0;font-size:18px">Recibe tu plan visual</h3>
                <p class="lead" style="font-size:14px">Genera automáticamente tus pilares, ideas de publicaciones y guiones cortos.</p>
              </article>
              <article class="w2-step-card">
                <div class="w2-step-num">3</div>
                <h3 style="margin:2px 0 0;font-size:18px">Publica y agenda citas</h3>
                <p class="lead" style="font-size:14px">Programa tus publicaciones en tus mejores horarios y recibe consultas por WhatsApp.</p>
              </article>
            </div>
          </section>

          <section id="w-plans">
            <div class="w-sec-head">
              <div>
                <p class="eyebrow">Plan</p>
                <h2>Elige cómo empezar con tu negocio</h2>
              </div>
            </div>
            <div class="grid4" style="margin-top:0">
              ${plansCatalog.map((pl) => `
                <article class="plan-card-saas ${pl.rec ? "rec" : ""}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <div class="plan-ico" style="background:${pl.pillBg === "#6F4CE0" ? "#DCD2FA" : pl.pillBg}">${pl.icon}</div>
                    <span class="chip" style="background:${pl.pillBg};color:${pl.pillColor}">${escapeHtml(pl.badge)}</span>
                  </div>
                  <div>
                    <h3 style="margin:4px 0 2px">${escapeHtml(pl.title)}</h3>
                    <p class="hint" style="margin:0">${escapeHtml(pl.sub)}</p>
                  </div>
                  <div style="display:flex;align-items:baseline;gap:6px">
                    <span class="pr">${escapeHtml(pl.price)}</span>
                    <span class="hint">${escapeHtml(pl.period)}</span>
                  </div>
                  <div>
                    ${pl.features.map((f) => `<div class="plan-check">${checkSvg}<span>${escapeHtml(f)}</span></div>`).join("")}
                  </div>
                  <button class="cta sm ${pl.rec ? "" : "ghost"}" style="margin-top:auto" type="button" data-nav="registro">${escapeHtml(pl.btnText)}</button>
                </article>
              `).join("")}
            </div>
          </section>

          <section class="w-cta-band">
            <div>
              <h2 style="margin:0 0 6px">Lanza tu calendario de contenido hoy</h2>
              <p class="lead" style="font-size:15px">Regístrate o inicia sesión en segundos y empieza a llenar tu agenda.</p>
            </div>
            <div style="display:flex;gap:12px;flex-wrap:wrap">
              <button class="cta" type="button" data-nav="registro">Registrarse</button>
              <button class="cta ghost" type="button" data-nav="login">Iniciar sesión</button>
            </div>
          </section>

          <footer style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:18px 4px 8px;border-top:1px solid #EFE7F3;font-size:13px;color:#7D6689">
            <span>© ${new Date().getFullYear()} PlanConect · Contenido estratégico para emprendimientos de belleza</span>
            <div style="display:flex;gap:16px;flex-wrap:wrap">
              <a href="terminos.html" style="color:#6F4CE0;text-decoration:none;font-weight:600">Términos de uso</a>
              <a href="privacidad.html" style="color:#6F4CE0;text-decoration:none;font-weight:600">Política de privacidad</a>
            </div>
          </footer>
        </div>
      </div>
    `;
  }

  function renderAuthShell({ title, desc, bullets = [], previewHtml = "", formHtml = "" }) {
    const lotusSvg = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20c4.5 0 7.5-3 7.5-7-2.5 0-4.8 1-7.5 3.5C9.3 14 7 13 4.5 13c0 4 3 7 7.5 7z"/><path d="M12 16.5c2.2-2.8 3-6.5 0-11-3 4.5-2.2 8.2 0 11z"/></svg>`;
    const defaultPreview = `
      <div class="auth-preview">
        <div class="auth-prev-head">
          <b>Vista previa de tu estudio</b>
          <span class="chip reel">✨ IA + Ecuador</span>
        </div>
        <div class="auth-prev-grid">
          <div class="auth-prev-item">
            <img src="assets/salon.jpg" alt="Salón">
            <span class="chip reel">Reel</span>
            <small>Tendencia semanal</small>
          </div>
          <div class="auth-prev-item">
            <img src="assets/nails.jpg" alt="Uñas">
            <span class="chip car">Carrusel</span>
            <small>Tips de cuidado</small>
          </div>
          <div class="auth-prev-item">
            <img src="assets/lashes.jpg" alt="Pestañas">
            <span class="chip his">Historia</span>
            <small>Promo del mes</small>
          </div>
        </div>
        <div class="auth-prev-foot">
          <span>📲 Recordatorio WhatsApp</span>
          <span>📅 Fechas clave Ecuador</span>
        </div>
      </div>
    `;
    return `
      ${renderThemeButton("theme-float")}
      <div class="auth">
        <aside class="left">
          <div class="w3-brand-wrap" data-nav="bienvenida">
            <div class="w3-brand-emblem">${lotusSvg}</div>
            <div class="w3-brand-txt">
              <b>PlanConect</b>
              <span>Planifica · Crea · Conecta</span>
            </div>
          </div>
          <div class="auth-hero-copy">
            <h2>${title}</h2>
            <p>${desc}</p>
            <ul class="pts auth-pts">
              ${bullets.map((item) => `<li><span>${item}</span></li>`).join("")}
            </ul>
          </div>
          ${previewHtml || defaultPreview}
        </aside>
        <main class="right">
          <div class="auth-card">
            ${formHtml}
          </div>
        </main>
      </div>
    `;
  }

  function renderLogin() {
    return renderAuthShell({
      title: "Tu contenido de belleza, con estrategia",
      desc: "Organiza tu calendario del mes, crea copys y guiones con IA y recuerda tus publicaciones a tiempo.",
      bullets: [
        "Líneas temáticas pensadas para tu especialidad",
        "Calendario mensual adaptado a fechas de Ecuador",
        `Formatos listos para ${renderSocialIcons(["Instagram", "TikTok", "WhatsApp Business"], 18)}`
      ],
      formHtml: `
        <form class="form" id="login-form" autocomplete="off">
          <div class="auth-card-head">
            <button type="button" class="auth-back-pill" data-nav="bienvenida">← Volver al inicio</button>
            <h1>Iniciar sesión</h1>
            <p class="lead">Ingresa con Google o con tu correo electrónico.</p>
          </div>
          <div id="gis-login-wrap" class="auth-gis-wrap"></div>
          <div class="sep"><span>o con tu correo electrónico</span></div>
          <label class="f">Correo electrónico
            <input type="email" id="login-email" autocomplete="off" placeholder="tu@correo.com" value="" required>
          </label>
          <label class="f">Contraseña
            <input type="password" id="login-pass" autocomplete="new-password" placeholder="Tu contraseña" value="" required>
          </label>
          <div class="row">
            <label class="chk"><input type="checkbox" id="login-remember"><span>Recordarme</span></label>
            <a href="#recuperar" id="link-forgot">¿Olvidaste tu contraseña?</a>
          </div>
          <button class="cta auth-submit" type="submit">Iniciar sesión</button>
          <p class="hint" style="text-align:center;margin:2px 0 0">¿Aún no tienes cuenta? <a href="#registro" data-nav="registro">Crear cuenta gratis</a></p>
        </form>
      `
    });
  }

  function renderRegistro() {
    const regPreview = `
      <div class="auth-preview auth-steps-preview">
        <div class="auth-prev-head">
          <b>Así empiezas en PlanConect</b>
          <span class="chip reel">En minutos</span>
        </div>
        <div class="auth-step-list">
          <div class="auth-step-row">
            <span class="auth-step-num">1</span>
            <div><b>Configura tu perfil</b><small>Elige tu rubro de belleza, ciudad y WhatsApp</small></div>
          </div>
          <div class="auth-step-row">
            <span class="auth-step-num">2</span>
            <div><b>Activa tu calendario del mes</b><small>Ideas, copys y guiones con fechas de Ecuador</small></div>
          </div>
          <div class="auth-step-row">
            <span class="auth-step-num">3</span>
            <div><b>Publica y mide tus citas</b><small>Recordatorios por WhatsApp y seguimiento real</small></div>
          </div>
        </div>
      </div>
    `;
    return renderAuthShell({
      title: "Organiza tus redes y atrae más clientas",
      desc: "Diseñada para salones, uñas, pestañas, skincare, spa y barberías que buscan constancia sin complicarse.",
      bullets: [
        "Plan Free incluido para comenzar a planificar",
        "Contenido y guiones listos sin prompts técnicos",
        "Pago local sencillo con PayPhone cuando decidas ampliar"
      ],
      previewHtml: regPreview,
      formHtml: `
        <form class="form form-reg" id="register-form" autocomplete="off">
          <div class="auth-card-head">
            <button type="button" class="auth-back-pill" data-nav="bienvenida">← Volver al inicio</button>
            <h1>Crear cuenta</h1>
            <p class="lead">Regístrate con Google o completa tus datos para empezar.</p>
          </div>
          <div id="gis-reg-wrap" class="auth-gis-wrap"></div>
          <div class="sep"><span>o regístrate con tu correo</span></div>
          <div class="auth-field-row">
            <label class="f">Nombre
              <input type="text" id="reg-name" autocomplete="off" placeholder="Tu nombre" value="">
            </label>
            <label class="f">Correo electrónico
              <input type="email" id="reg-email" autocomplete="off" placeholder="tu@correo.com" value="" required>
            </label>
          </div>
          <div>
            <label class="f">Contraseña
              <input type="password" id="reg-pass" autocomplete="new-password" placeholder="Mínimo 8 caracteres" value="" required>
            </label>
            <div class="bar" style="margin-top:8px"><i id="pass-bar" style="width:10%"></i></div>
            <p class="hint" id="pass-hint" style="margin:5px 0 0">Usa al menos 8 caracteres para proteger tu cuenta</p>
          </div>
          <label class="chk">
            <input type="checkbox" id="reg-terms" checked>
            <span>Acepto los <a href="#" id="link-terms">términos de uso</a> y la <a href="#" id="link-privacy">política de privacidad</a>.</span>
          </label>
          <button class="cta auth-submit" type="submit">Crear mi cuenta</button>
          <p class="hint" style="text-align:center;margin:0">¿Ya tienes cuenta? <a href="#login" data-nav="login">Iniciar sesión</a></p>
        </form>
      `
    });
  }

  function renderGoogleAuth() {
    const isReg = state.session.googleOrigin === "registro";
    const gClientId = (state.adminData?.integrations?.googleClientId || DEFAULT_GOOGLE_CLIENT_ID || "").trim();
    return `
      ${renderThemeButton("theme-float")}
      <div class="auth" style="align-items:center;justify-content:center;padding:32px 16px">
        <div class="card" style="max-width:460px;width:100%;display:flex;flex-direction:column;gap:20px;box-shadow:0 12px 32px rgba(57,50,59,0.08)">
          <div style="display:flex;align-items:center;gap:12px">
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/>
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"/>
              <path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.3C.5 8.2 0 10.1 0 12s.5 3.8 1.3 5.4l4-3.1z"/>
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/>
            </svg>
            <div>
              <h2 style="margin:0;font-size:22px">${isReg ? "Regístrate con Google" : "Inicia sesión con Google"}</h2>
              <span class="hint">Autenticación segura en <b>PlanConect</b></span>
            </div>
          </div>
          ${gClientId ? `
            <p class="lead" style="font-size:15px">Pulsa el botón oficial de Google para continuar con tu cuenta de Google.</p>
            <div id="gis-btn-wrap" style="display:flex;justify-content:center;min-height:44px"></div>
          ` : `
            <div class="notice-box" style="margin:0">
              <b>Falta conectar Google OAuth Client ID</b><br>
              Configúralo en Administración o ingresa con tu correo electrónico y contraseña.
            </div>
          `}
          <div style="display:flex;flex-direction:column;gap:10px">
            <button type="button" class="cta ghost" data-nav="${isReg ? "registro" : "login"}">${isReg ? "Registrarse con correo electrónico" : "Entrar con correo electrónico"}</button>
          </div>
          <div class="row" style="padding-top:6px;border-top:1px solid #E6DDE8">
            <a href="#${isReg ? "registro" : "login"}" data-nav="${isReg ? "registro" : "login"}">← Volver</a>
            <a href="#bienvenida" data-nav="bienvenida">Inicio</a>
          </div>
        </div>
      </div>
    `;
  }

  function renderVerificarCorreo() {
    const pv = state.session.pendingVerification || {
      email: state.session.email || "tu.cuenta@gmail.com",
      name: state.session.userName || "Emprendedora",
      sent: false,
      via: "Enviando..."
    };
    return renderAuthShell({
      title: "Verifica tu correo electrónico",
      desc: "Confirmamos tu correo en un solo clic para proteger tu cuenta e iniciar tu sesión automáticamente.",
      bullets: [
        "Sin códigos numéricos que copiar",
        "Solo presiona «Verificar correo» en el mensaje",
        "Inicio de sesión automático al aceptar"
      ],
      previewHtml: `
        <div class="mini">
          <b>Correo a verificar</b>
          <div class="r"><span>${escapeHtml(pv.email)}</span><span class="chip reel">Esperando clic</span></div>
        </div>
      `,
      formHtml: `
        <div class="form" id="verify-email-form">
          <div class="auth-card-head">
            <button type="button" class="auth-back-pill" data-nav="registro">← Cambiar correo</button>
            <h1>Revisa tu correo electrónico</h1>
            <p class="lead">Enviamos un enlace de confirmación a <b>${escapeHtml(pv.email)}</b>. Abre el mensaje y pulsa <b>Verificar correo</b> para entrar automáticamente.</p>
          </div>
          <div class="notice-box" style="display:flex;flex-direction:column;gap:8px">
            ${pv.sent
              ? `<div><b>Correo enviado vía ${escapeHtml(pv.via)}.</b> Revisa tu bandeja de entrada (o carpeta de spam) y haz clic en <b>Verificar correo</b>.</div>
                 <div class="hint" style="margin:0">⏳ Esta pantalla también iniciará sesión automáticamente en cuanto aceptes el enlace.</div>`
              : pv.via === "Enviando..."
                ? `<div>Enviando enlace de verificación a <b>${escapeHtml(pv.email)}</b>...</div>`
                : `<div><b>Estado (${escapeHtml(pv.via)}):</b> ${isPhpBackendHost()
                    ? "No pudimos confirmar el envío automático. Prueba reenviar el enlace o revisa tu carpeta de spam."
                    : "En entorno local sin servidor SMTP activo, puedes simular la confirmación directa:"}</div>`
            }
            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:4px">
              <a href="https://mail.google.com/" target="_blank" rel="noopener noreferrer" class="cta sm">Abrir Gmail ↗</a>
              ${!isPhpBackendHost() ? `<button type="button" class="cta ghost sm" id="btn-sim-verify-link">✓ Simular Verificar correo</button>` : ""}
            </div>
          </div>
          <div class="row" style="margin-top:6px">
            <button type="button" class="cta ghost sm" id="btn-resend-ver">Reenviar correo</button>
            <a href="#login" data-nav="login">Volver a Iniciar sesión</a>
          </div>
        </div>
      `
    });
  }

  function renderRecuperar() {
    const step = state.session.recoveryStep || 1;
    const mail = state.session.recoveryEmail || state.session.email || "";
    const code = state.session.recoveryCode || "482910";

    let stepBody = "";
    if (step === 1) {
      stepBody = `
        <div>
          <h1>¿Olvidaste tu contraseña?</h1>
          <p class="lead" style="margin-top:8px">Ingresa tu correo y te enviaremos un código para restablecerla.</p>
        </div>
        <form class="form" id="rec-step1-form">
          <label class="f">Correo electrónico
            <input type="email" id="rec-email" autocomplete="email" placeholder="tu@correo.com" value="${escapeHtml(mail)}" required>
          </label>
          <button class="cta" type="submit">Enviar código de recuperación</button>
        </form>
        <div class="row">
          <a href="#login" data-nav="login">← Volver a iniciar sesión</a>
          <a href="https://accounts.google.com/signin/recovery" target="_blank" rel="noopener noreferrer">Recuperar cuenta Google ↗</a>
        </div>
      `;
    } else if (step === 2) {
      const recSent = !!state.session.recoverySent;
      stepBody = `
        <div>
          <h1>Verifica tu correo</h1>
          <p class="lead" style="margin-top:8px">Enviamos un código de 6 dígitos a <b>${escapeHtml(mail)}</b>.</p>
        </div>
        <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:6px">
          ${recSent
            ? `<span class="lbl">Correo enviado</span><span style="font-size:14px">Revisa tu bandeja de entrada o spam en <b>${escapeHtml(mail)}</b>.</span>`
            : `<span class="lbl">Vista previa (${escapeHtml(state.session.recoveryVia || "entorno local")})</span><span style="font-size:14px">Código de prueba: <b style="font-size:18px;letter-spacing:2px;color:#7D6689">${escapeHtml(code)}</b></span>`
          }
          <a href="https://mail.google.com/" target="_blank" rel="noopener noreferrer" style="font-size:13px">Abrir Gmail ↗</a>
        </div>
        <form class="form" id="rec-step2-form">
          <label class="f">Código de verificación
            <input type="text" id="rec-code" placeholder="Ingresa los 6 dígitos" value="${recSent ? "" : escapeHtml(code)}" required>
          </label>
          <button class="cta" type="submit">Verificar código</button>
        </form>
        <div class="row">
          <button type="button" class="small-link" id="rec-back-1">← Cambiar correo</button>
          <button type="button" class="small-link" id="rec-resend">Reenviar código</button>
        </div>
      `;
    } else {
      stepBody = `
        <div>
          <h1>Crea tu nueva contraseña</h1>
          <p class="lead" style="margin-top:8px">Actualiza el acceso para <b>${escapeHtml(mail)}</b>.</p>
        </div>
        <form class="form" id="rec-step3-form">
          <label class="f">Nueva contraseña
            <input type="password" id="rec-new-pass" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required>
          </label>
          <label class="f">Confirmar contraseña
            <input type="password" id="rec-confirm-pass" autocomplete="new-password" placeholder="Repite tu contraseña" required>
          </label>
          <button class="cta" type="submit">Guardar nueva contraseña</button>
        </form>
        <div class="row">
          <a href="#login" data-nav="login">Cancelar y volver</a>
        </div>
      `;
    }

    return renderAuthShell({
      title: "Recupera tu acceso en segundos",
      desc: "Protege tu cuenta y retoma rápido tu calendario editorial sin perder tus avances.",
      bullets: [
        "Verificación rápida por código al correo",
        "Tu calendario y avances siguen intactos",
        "Acceso inmediato al confirmar"
      ],
      previewHtml: `
        <div class="mini">
          <b>Tu espacio sigue protegido</b>
          <div class="r"><span>${escapeHtml(state.business.name || "Tu emprendimiento")}</span><span class="chip reel">Listo</span></div>
        </div>
      `,
      formHtml: `<div class="form">${stepBody}</div>`
    });
  }



  function renderOnboarding() {
    const step = state.session.onboardingStep || 2;
    const b = state.business;
    const netsSummary = b.networks.length ? b.networks.map((n) => n === "WhatsApp Business" ? "WhatsApp" : n).join(", ") : "Sin seleccionar";
    const tonesSummary = b.tones.length ? b.tones.join(", ") : "Cercano";

    let stepFormHtml = "";
    if (step === 2) {
      stepFormHtml = `
        <div>
          <h1>Cuéntanos de tu negocio</h1>
          <p class="lead" style="margin-top:8px">Con estos datos la IA propone contenido a tu medida.</p>
        </div>
        <div>
          <b style="font-size:14px">Logo del negocio (opcional)</b>
          <div class="logo-upload" style="margin-top:8px">
            <div class="logo-preview" id="ob-logo-preview">${renderLogoContent(b.name)}</div>
            <div class="acts">
              <label class="cta ghost sm" style="cursor:pointer">
                Subir logo
                <input type="file" id="ob-logo-input" accept="image/*" style="display:none">
              </label>
              ${b.logoDataUrl ? `<button type="button" class="cta ghost sm" id="ob-logo-clear">Quitar</button>` : ""}
            </div>
          </div>
        </div>
        <label class="f">Nombre del negocio
          <input type="text" id="ob-name" placeholder="Ej. Salón Brisa" value="${escapeHtml(b.name)}">
        </label>
        <div>
          <b style="font-size:14px">Tipo de negocio</b>
          <div class="opts" style="margin-top:8px">
            ${getAvailableBusinessTypes().map((t) => `
              <label class="opt ${b.type === t ? "on" : ""}">
                <input type="radio" name="ob-type" value="${escapeHtml(t)}" ${b.type === t ? "checked" : ""}>${escapeHtml(t)}
              </label>
            `).join("")}
          </div>
        </div>
        <label class="f">Descripción del negocio
          <textarea id="ob-desc" placeholder="Cuéntanos qué hace especial a tu negocio">${escapeHtml(b.description)}</textarea>
        </label>
        <label class="f">Servicios o productos que ofreces
          <input type="text" id="ob-services" placeholder="Ej. corte, color, tratamientos" value="${escapeHtml(b.services)}">
        </label>
        <label class="f">Ciudad o zona
          <input type="text" id="ob-location" placeholder="Ej. Guayaquil, Quito o tu ciudad" value="${escapeHtml(b.location)}">
        </label>
        <div>
          <b style="font-size:14px">Nivel de precios de tu negocio</b>
          <div class="opts-3" style="margin-top:8px">
            ${PRICE_TIERS.map((tier) => `
              <label class="opt ${b.priceTier === tier ? "on" : ""}">
                <input type="radio" name="ob-tier" value="${escapeHtml(tier)}" ${b.priceTier === tier ? "checked" : ""}>${escapeHtml(tier)}
              </label>
            `).join("")}
          </div>
        </div>
        <div>
          <b style="font-size:14px">¿Dónde publicas?</b>
          <div class="opts" style="margin-top:8px">
            ${SOCIAL_NETWORKS.map((net) => `
              <label class="opt opt-social ${b.networks.includes(net) ? "on" : ""}" title="${escapeHtml(net)}">
                <input type="checkbox" class="ob-net" value="${escapeHtml(net)}" ${b.networks.includes(net) ? "checked" : ""}>
                ${renderSocialIcon(net, 26)}
              </label>
            `).join("")}
          </div>
        </div>
        <div>
          <b style="font-size:14px">Tono de tu marca</b>
          <div class="chips" style="margin-top:8px">
            ${BRAND_TONES.map((tone) => `
              <button type="button" class="chip-btn ob-tone ${b.tones.includes(tone) ? "on" : ""}" data-tone="${escapeHtml(tone)}">${escapeHtml(tone)}</button>
            `).join("")}
          </div>
        </div>
        <div class="foot">
          <button class="cta ghost" type="button" id="ob-back">Volver</button>
          <button class="cta" type="button" id="ob-next">Continuar</button>
        </div>
      `;
    } else if (step === 3) {
      const audiences = ["Mujeres y familias de la zona", "Jóvenes y adultos (18-35)", "Profesionales con poco tiempo", "Caballeros y cuidado personal"];
      const channels = ["WhatsApp", "Instagram DM", "Llamada telefónica", "Visita presencial"];
      stepFormHtml = `
        <div>
          <h1>¿A quién quieres llegar?</h1>
          <p class="lead" style="margin-top:8px">Define tu audiencia principal para ajustar los mensajes.</p>
        </div>
        <div>
          <b style="font-size:14px">Público principal</b>
          <div class="opts" style="margin-top:8px">
            ${audiences.map((aud) => `
              <label class="opt ${b.audience === aud ? "on" : ""}">
                <input type="radio" name="ob-aud" value="${escapeHtml(aud)}" ${b.audience === aud ? "checked" : ""}>${escapeHtml(aud)}
              </label>
            `).join("")}
          </div>
        </div>
        <label class="f">Qué buscan o qué problema resuelves
          <textarea id="ob-need" placeholder="Ej. Cuidado capilar sin maltrato y atención rápida">${escapeHtml(b.audienceNeed)}</textarea>
        </label>
        <div>
          <b style="font-size:14px">¿Por dónde prefieres recibir reservas?</b>
          <div class="opts" style="margin-top:8px">
            ${channels.map((ch) => `
              <label class="opt opt-social ${b.bookingChannel === ch ? "on" : ""}" title="${escapeHtml(ch)}">
                <input type="radio" name="ob-channel" value="${escapeHtml(ch)}" ${b.bookingChannel === ch ? "checked" : ""}>
                ${renderSocialIcon(ch, 24)}
              </label>
            `).join("")}
          </div>
        </div>
        <label class="f">Tu número de WhatsApp
          <input type="tel" id="ob-wa" value="${escapeHtml(b.socialLinks?.whatsapp || "")}" placeholder="Ej. 0991234567">
        </label>
        <label class="f">Horarios de mayor movimiento
          <input type="text" id="ob-peak" value="${escapeHtml(b.peakTime)}" placeholder="Ej. Tardes y fines de semana">
        </label>
        <div class="foot">
          <button class="cta ghost" type="button" id="ob-back">Volver</button>
          <button class="cta" type="button" id="ob-next">Continuar</button>
        </div>
      `;
    } else {
      const goals = ["Llenar agenda", "Vender stock de productos", "Posicionar marca", "Impulsar promociones"];
      stepFormHtml = `
        <div>
          <h1>Preferencias de contenido</h1>
          <p class="lead" style="margin-top:8px">Último paso para generar tu diagnóstico, estrategia y calendario.</p>
        </div>
        <div>
          <b style="font-size:14px">Objetivo principal del mes</b>
          <div class="opts" style="margin-top:8px">
            ${goals.map((g) => `
              <label class="opt ${b.monthlyGoal === g ? "on" : ""}">
                <input type="radio" name="ob-goal" value="${escapeHtml(g)}" ${b.monthlyGoal === g ? "checked" : ""}>${escapeHtml(g)}
              </label>
            `).join("")}
          </div>
        </div>
        <div>
          <b style="font-size:14px">Formatos que te gustaría publicar</b>
          <div class="chips" style="margin-top:8px">
            ${["Reel", "Carrusel", "Historia", "Foto"].map((fmt) => `
              <button type="button" class="chip-btn ob-fmt ${b.preferredFormats.includes(fmt) ? "on" : ""}" data-fmt="${escapeHtml(fmt)}">${escapeHtml(fmt)}</button>
            `).join("")}
          </div>
        </div>
        <label class="f">Frecuencia semanal
          <select id="ob-freq">
            <option value="2" ${b.postsPerWeek === 2 ? "selected" : ""}>2 publicaciones por semana</option>
            <option value="3" ${b.postsPerWeek === 3 ? "selected" : ""}>3 publicaciones por semana</option>
            <option value="4" ${b.postsPerWeek === 4 ? "selected" : ""}>4 publicaciones por semana</option>
          </select>
        </label>
        <div class="foot">
          <button class="cta ghost" type="button" id="ob-back">Volver</button>
          <button class="cta" type="button" id="ob-finish">Finalizar y crear mi plan</button>
        </div>
      `;
    }

    return `
      <div class="app">
        <header class="top2">
          <div class="brand" id="ob-brand">PlanConect</div>
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
            <div class="stp">
              <button type="button" class="d" data-ob-step="1">1 · Cuenta</button>
              <button type="button" class="${step === 2 ? "n" : step > 2 ? "d" : ""}" data-ob-step="2">2 · Negocio</button>
              <button type="button" class="${step === 3 ? "n" : step > 3 ? "d" : ""}" data-ob-step="3">3 · Audiencia</button>
              <button type="button" class="${step === 4 ? "n" : ""}" data-ob-step="4">4 · Contenido</button>
            </div>
            ${renderThemeButton()}
          </div>
        </header>
        <div class="cfg">
          <section class="card">${stepFormHtml}</section>
          <aside class="card">
            <h3>Así va tu perfil</h3>
            <div style="display:flex;gap:14px;align-items:center">
              <div class="av" id="ob-preview-av">${renderLogoContent(b.name)}</div>
              <div>
                <b id="ob-preview-name">${escapeHtml(b.name || "[Nombre del negocio]")}</b>
                <div class="hint" id="ob-preview-sub">${escapeHtml(b.type)} · ${escapeHtml(b.location || "Tu ciudad")}</div>
              </div>
            </div>
            <div>
              <div class="kv"><span>Redes</span><span id="ob-preview-nets">${renderSocialIcons(b.networks, 20)}</span></div>
              <div class="kv"><span>Tono</span><span id="ob-preview-tone">${escapeHtml(tonesSummary)}</span></div>
              <div class="kv"><span>Siguiente</span><span>${step === 2 ? "Audiencia" : step === 3 ? "Contenido" : "Panel inicial"}</span></div>
            </div>
            <div class="tip">Podrás cambiar estos datos cuando quieras desde Mi negocio.</div>
          </aside>
        </div>
      </div>
    `;
  }

  function renderPanel() {
    enforceLocalSubscriptionExpiry();
    const subStatus = getSubscriptionStatus();
    const expiredWarn = state.ui?.payphoneNotice?.type === "error" ? getPayphoneNoticeDisplay(state.ui.payphoneNotice) : null;
    const subAlertHtml = expiredWarn ? `
      <div class="adm-alert-banner warn" style="margin-bottom:14px;gap:12px;flex-wrap:wrap">
        <span>⚠️ ${escapeHtml(expiredWarn.text)}</span>
        <button type="button" class="cta sm" data-nav="planes">Renovar en Mi Plan →</button>
      </div>
    ` : (subStatus.isPaid && subStatus.expiringSoon ? `
      <div class="adm-alert-banner warn" style="margin-bottom:14px;gap:12px;flex-wrap:wrap">
        <span>⏳ <b>${subStatus.daysLeft === 0 ? "Tu plan vence hoy" : `Tu plan vence en ${subStatus.daysLeft} día${subStatus.daysLeft === 1 ? "" : "s"}`}</b> (${escapeHtml(subStatus.renewalDate)}). PayPhone no cobra automático cada mes.</span>
        <button type="button" class="cta sm" data-nav="planes">Renovar plan →</button>
      </div>
    ` : "");

    const b = state.business || {};
    const userFirst = escapeHtml(state.session.userName || "bienvenida");
    const isConfigured = !!b.profileCompleted && !!b.name && !!b.type;

    if (!isConfigured) {
      return `
        <header class="bt-topbar">
          <div>
            <h1 class="bt-greeting">Buenos días, <span>${userFirst}</span> ✨</h1>
            <p class="lead" style="margin:6px 0 0">Antes de mostrarte ideas o métricas, cuéntanos un poco sobre tu negocio.</p>
          </div>
          <div class="bt-topbar-tools">
            <button type="button" class="cta sm" data-nav="mi-negocio">Editar tu perfil →</button>
          </div>
        </header>

        ${subAlertHtml}

        <section class="bt-onboard-hero">
          <div style="max-width:620px;display:flex;flex-direction:column;gap:8px">
            <span class="bt-opp-tag" style="align-self:flex-start;margin:0">Paso 1 · Conoce PlanConect</span>
            <h2>Personaliza tu perfil para activar tu estrategia</h2>
            <p class="lead" style="font-size:15px">Todavía no conocemos el nombre ni el rubro de tu negocio, así que tu meta está en <b>0 publicaciones</b> y <b>0 reservas</b>. Completa tu perfil y al instante generaremos tu calendario, estrategia e imágenes reales.</p>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px">
              <button type="button" class="cta" data-nav="mi-negocio">Editar tu perfil ahora →</button>
              <button type="button" class="cta ghost" data-nav="planes">Ver en Mi Plan</button>
            </div>
          </div>
        </section>

        <section>
          <h3 style="margin:0 0 14px">Conoce cómo usar la plataforma</h3>
          <div class="w2-steps-band">
            <article class="w2-step-card">
              <div class="w2-step-num">1</div>
              <h3 style="margin:0;font-size:17px">Mi perfil</h3>
              <p class="hint" style="margin:0">Define si eres salón, barbería, estudio de uñas, spa, pestañas o maquillaje y agrega tu WhatsApp.</p>
              <button type="button" class="small-link" data-nav="mi-negocio" style="align-self:flex-start;margin-top:auto">Ir a Mi perfil →</button>
            </article>
            <article class="w2-step-card">
              <div class="w2-step-num">2</div>
              <h3 style="margin:0;font-size:17px">Mi Plan</h3>
              <p class="hint" style="margin:0">${state.subscription ? `Plan elegido: <b>${escapeHtml(displayPlanName(state.subscription))}</b>.` : "Todavía no has elegido ningún plan. Revisa las opciones y escoge el ideal para tu negocio."}</p>
              <button type="button" class="small-link" data-nav="planes" style="align-self:flex-start;margin-top:auto">Ir a Mi Plan →</button>
            </article>
            <article class="w2-step-card">
              <div class="w2-step-num">3</div>
              <h3 style="margin:0;font-size:17px">Herramientas y Calendario</h3>
              <p class="hint" style="margin:0">Al guardar tu perfil se activan tu meta real (0/15), tu semana de contenido, mejores horarios y tu calendario.</p>
              <button type="button" class="small-link" data-nav="calendario" style="align-self:flex-start;margin-top:auto">Ver Calendario →</button>
            </article>
          </div>
        </section>
      `;
    }

    const plan = getActivePlan();
    ensurePlanCategoriesAndSeasonal(plan);
    const imgMap = getPlanPostImageMap(plan, b);
    const posts = (plan.posts || []).slice().sort((a, b2) => a.day - b2.day);
    const pendingToday = posts.filter((p) => p.isToday && p.status !== "Publicada");
    const todayOrNext = pendingToday[0] || posts.find((p) => p.status !== "Publicada") || posts[0];
    const remindersList = getPendingReminders(plan);
    const nextRem = remindersList[0];
    const weekPosts = posts.filter((p) => p.day >= (plan.todayDay || 1)).slice(0, 3);
    const bookingsCount = Number(b.bookingCount || 0);
    const mix = computeStrategyMix(b);
    const opp = getWeeklyOpportunity(b);
    const donutStyle = `background:conic-gradient(#6F4CE0 0% ${mix.education}%, #E5A6C5 ${mix.education}% ${mix.education + mix.socialProof}%, #F2D8CA ${mix.education + mix.socialProof}% 100%)`;

    return `
      <header class="bt-topbar">
        <div>
          <h1 class="bt-greeting">Buenos días, <span>${userFirst}</span> ✨</h1>
          <p class="lead" style="margin:6px 0 0">Tu estrategia de contenido y nuevas oportunidades para <b>${escapeHtml(b.name)}</b>.</p>
        </div>
        <div class="bt-topbar-tools">
          <button type="button" class="bt-pill-date" data-nav="calendario" title="Ver calendario editorial">📅 ${escapeHtml(plan.monthLabel)} ⌄</button>
          <button type="button" class="bt-icon-btn" id="btn-panel-alerts" title="Recordatorios de publicación (${remindersList.length})">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            ${remindersList.length ? `<span class="bt-icon-dot"></span>` : ""}
          </button>
          <button type="button" class="bt-icon-btn" data-nav="mi-negocio" title="Perfil de ${escapeHtml(b.name)}">
            <b>${escapeHtml((state.session.userName || b.name || "U").charAt(0).toUpperCase())}</b>
          </button>
        </div>
      </header>

      ${subAlertHtml}

      ${nextRem ? `
        <section class="bt-rem-bar">
          <div>
            <span class="chip ${nextRem.day <= (plan.todayDay || 3) ? "his" : "car"}" style="font-size:11px">🔔 ${escapeHtml(nextRem.urgency)} · ${nextRem.day} ${escapeHtml(plan.shortMonth)}</span>
            <b style="margin-left:8px;font-size:14.5px">${escapeHtml(nextRem.title)}</b>
            <span class="hint" style="margin-left:6px">(${escapeHtml(nextRem.network)} · ${escapeHtml(nextRem.format)})</span>
          </div>
          <div class="acts">
            <button type="button" class="cta ghost sm" id="btn-rem-ics-top">📆 Agregar mes a Calendar</button>
          </div>
        </section>
      ` : ""}

      <section class="bt-opp-banner">
        <div class="bt-opp-sparkle">✦</div>
        <div class="bt-opp-copy">
          <span class="bt-opp-tag">${escapeHtml(opp.tag)}</span>
          <h2>${escapeHtml(opp.headline)}</h2>
          <p>${escapeHtml(opp.desc)}</p>
          <button type="button" class="cta sm bt-btn-plum" id="btn-add-opp">📅 Añadir al calendario →</button>
        </div>
        <div class="bt-opp-photo">
          <img src="${opp.img}" alt="${escapeHtml(b.type)}">
        </div>
      </section>

      <section class="bt-goal-bar">
        <div class="bt-goal-head">
          <div>
            <b style="font-size:15px">Tu meta de ${escapeHtml(plan.monthLabel.toLowerCase())}: ${bookingsCount} reservas de 15 estimadas</b>
            <span class="hint" style="display:block;margin-top:2px">${bookingsCount === 0 ? "Tu contador inicia en 0. Registra tus primeras publicaciones y citas en Seguimiento de resultados." : "¡Vas por excelente camino! Publicar hoy te acerca a llenar tu agenda."}</span>
          </div>
          <span class="chip reel">${Math.min(100, Math.round((bookingsCount / 15) * 100))}%</span>
        </div>
        <div class="bt-goal-track">
          <div class="bt-goal-fill" style="width:${Math.min(100, Math.round((bookingsCount / 15) * 100))}%"></div>
        </div>
      </section>

      <section class="bt-home-grid">
        <div class="card">
          <div class="row" style="margin-bottom:14px">
            <h3 style="margin:0">✦ Tu semana de contenido</h3>
            <button type="button" class="small-link" data-nav="calendario">Ver calendario →</button>
          </div>
          <div class="bt-week-cards">
            ${weekPosts.map((p, idx) => {
              const img = p.customImage || imgMap[p.id] || getBeautyImageForPost(p, b, idx);
              const wf = getPostWorkflowStatus(p);
              return `
                <article class="bt-post-card" data-open-post="${p.id}">
                  <div class="bt-post-cover">
                    <img src="${img}" alt="${escapeHtml(p.title)}">
                    <span class="bt-net-badge">${renderSocialIcon(p.network, 14)} ${escapeHtml(p.network)}</span>
                    <span class="bt-status-pill ${wf.cls}">${escapeHtml(wf.label)}</span>
                  </div>
                  <div class="bt-post-body">
                    <b>${escapeHtml(p.title)}</b>
                    <div class="bt-post-foot">
                      <span>📅 ${escapeHtml(getShortWeekday(p.weekday || getWeekdayName(plan, p.day)))}, ${p.day} ${escapeHtml(plan.shortMonth)}</span>
                      <span>· ${escapeHtml(p.format)}</span>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="card">
            <div class="row" style="margin-bottom:12px">
              <h3 style="margin:0">Tu mezcla de contenido</h3>
              <button type="button" class="small-link" data-nav="estrategia">Por qué →</button>
            </div>
            <div class="bt-donut-wrap">
              <div class="bt-donut" style="${donutStyle}">
                <div class="bt-donut-hole">
                  <b>${mix.education}%</b>
                  <span>Educación</span>
                </div>
              </div>
              <div class="mix-legend" style="flex-direction:column;gap:8px;margin-top:0">
                <span><i class="mix-dot" style="background:#6F4CE0"></i><b>${mix.education}%</b> Educación y cuidado</span>
                <span><i class="mix-dot" style="background:#E5A6C5"></i><b>${mix.socialProof}%</b> Prueba social</span>
                <span><i class="mix-dot" style="background:#F2D8CA"></i><b>${mix.sales}%</b> Conversión</span>
              </div>
            </div>
            <p class="hint" style="margin:12px 0 0">${escapeHtml(mix.reason)}</p>
          </div>

          <div class="bt-next-card">
            <span class="bt-opp-tag" style="align-self:flex-start;margin:0">✦ Tu próximo paso</span>
            <h3>${escapeHtml(todayOrNext ? todayOrNext.title : "Crear publicación de hoy")}</h3>
            <p class="lead" style="font-size:13.5px;margin:0">Abre el estudio de publicaciones para generar gancho, guion y copy optimizados para reservar citas.</p>
            <div style="margin-top:4px">
              <button type="button" class="cta sm bt-btn-plum" id="btn-step-today">Crear publicación →</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderMiNegocio() {
    const b = state.business;
    const isCompleted = !!b.profileCompleted && !!b.name && !!b.type;
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Mi perfil</p>
          <h1>${isCompleted ? `Perfil de ${escapeHtml(b.name)}` : "Cuéntanos sobre tu negocio"}</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          ${isCompleted ? `<button class="cta ghost" type="button" id="btn-adapt-niche">✨ Actualizar ideas por rubro</button>` : ""}
          <button class="cta" type="button" id="btn-save-business">${isCompleted ? "Guardar cambios" : "Guardar perfil y activar panel"}</button>
        </div>
      </div>
      <p class="lead" style="margin-top:-16px">${isCompleted ? "Actualiza tu marca cuando quieras. Tu estrategia, tus imágenes y tu calendario se adaptan automáticamente." : "Llena estos datos básicos para personalizar tu Inicio, tus líneas temáticas y tu calendario."}</p>
      <section class="cols">
        <div class="card" style="display:flex;flex-direction:column;gap:18px">
          <h3>Datos del emprendimiento</h3>
          <div>
            <b style="font-size:14px">Logo del negocio (opcional)</b>
            <div class="logo-upload" style="margin-top:8px">
              <div class="logo-preview" id="mn-logo-preview">${renderLogoContent(b.name || state.session.userName)}</div>
              <div class="acts">
                <label class="cta ghost sm" style="cursor:pointer">
                  Subir logo
                  <input type="file" id="mn-logo-input" accept="image/*" style="display:none">
                </label>
                ${b.logoDataUrl ? `<button type="button" class="cta ghost sm" id="mn-logo-clear">Quitar</button>` : ""}
              </div>
            </div>
          </div>
          <label>Nombre del negocio *
            <input type="text" id="mn-name" placeholder="Ej. Estudio Brisa, Barbería Central, Glow Nails" value="${escapeHtml(b.name)}">
          </label>
          <div>
            <b style="font-size:14px">Tipo de negocio *</b>
            <div class="opts" style="margin-top:8px">
              ${getAvailableBusinessTypes().map((t) => `
                <label class="opt ${b.type === t ? "on" : ""}">
                  <input type="radio" name="mn-type" value="${escapeHtml(t)}" ${b.type === t ? "checked" : ""}>${escapeHtml(t)}
                </label>
              `).join("")}
            </div>
            <div id="mn-custom-type-wrap" style="margin-top:10px;${b.type === "Otro emprendimiento" ? "" : "display:none"}">
              <label>Especifica tu rubro o tipo de emprendimiento
                <input type="text" id="mn-custom-type" placeholder="Ej. Cafetería, Tienda de ropa, Fisioterapia, Yoga..." value="${escapeHtml(b.customType || "")}">
              </label>
            </div>
          </div>
          <label>Descripción breve
            <textarea id="mn-desc" placeholder="¿Qué hace especial a tu negocio?">${escapeHtml(b.description)}</textarea>
          </label>
          <label>Servicios principales que ofreces
            <input type="text" id="mn-services" placeholder="Ej. Cortes fade, barba, limpieza facial..." value="${escapeHtml(b.services)}">
          </label>
          <label>Ciudad o sector (opcional)
            <input type="text" id="mn-location" placeholder="Ej. Quito, Urdesa, Centro..." value="${escapeHtml(b.location)}">
          </label>
          <div>
            <b style="font-size:14px">Redes donde publicas</b>
            <div class="opts" style="margin-top:8px">
              ${SOCIAL_NETWORKS.map((net) => `
                <label class="opt opt-social ${b.networks.includes(net) ? "on" : ""}" title="${escapeHtml(net)}">
                  <input type="checkbox" class="mn-net" value="${escapeHtml(net)}" ${b.networks.includes(net) ? "checked" : ""}>
                  ${renderSocialIcon(net, 26)}
                </label>
              `).join("")}
            </div>
          </div>
          <div>
            <b style="font-size:14px">Tono de tu marca</b>
            <div class="chips" style="margin-top:8px">
              ${BRAND_TONES.map((tone) => `
                <button type="button" class="chip-btn mn-tone ${b.tones.includes(tone) ? "on" : ""}" data-tone="${escapeHtml(tone)}">${escapeHtml(tone)}</button>
              `).join("")}
            </div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:24px">
          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <h3>Tu cuenta y reservas</h3>
            <label>Tu nombre
              <input type="text" id="mn-user" value="${escapeHtml(state.session.userName)}">
            </label>
            <label>Correo electrónico
              <input type="email" id="mn-email" value="${escapeHtml(state.session.email)}">
            </label>
            <label>¿A quién quieres atraer?
              <input type="text" id="mn-audience" placeholder="Ej. Hombres jóvenes, clientas de uñas, etc." value="${escapeHtml(b.audience)}">
            </label>
            <label>Canal de reserva principal
              <input type="text" id="mn-channel" placeholder="WhatsApp" value="${escapeHtml(b.bookingChannel || "WhatsApp")}">
            </label>
            <div class="kv"><span>Plan actual</span><span><b>${escapeHtml(displayPlanName(state.subscription))}</b></span></div>
            <div class="mn-act-list">
              <button type="button" class="mn-act-row" id="btn-mn-change-pass">
                <span class="mn-act-left">
                  <span class="mn-act-ico" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>
                  <span><b>Cambiar contraseña</b><small>Actualiza tu clave de acceso</small></span>
                </span>
                <span class="mn-act-arrow">›</span>
              </button>
              <button type="button" class="mn-act-row" data-nav="planes">
                <span class="mn-act-left">
                  <span class="mn-act-ico" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></span>
                  <span><b>Mi Plan</b><small>Ver beneficios o renovar (${escapeHtml(displayPlanName(state.subscription))})</small></span>
                </span>
                <span class="mn-act-arrow">›</span>
              </button>
              <button type="button" class="mn-act-row" id="btn-mn-logout">
                <span class="mn-act-left">
                  <span class="mn-act-ico" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>
                  <span><b>Cerrar sesión</b><small>Salir de la plataforma de forma segura</small></span>
                </span>
                <span class="mn-act-arrow">›</span>
              </button>
              ${state.session?.role !== "admin" ? `
                <button type="button" class="mn-act-row danger" id="btn-mn-delete-account">
                  <span class="mn-act-left">
                    <span class="mn-act-ico danger" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></span>
                    <span><b>Eliminar cuenta</b><small>Solicitar baja o eliminar permanentemente</small></span>
                  </span>
                  <span class="mn-act-arrow">›</span>
                </button>
              ` : ""}
            </div>
          </div>
          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <h3>Número de WhatsApp</h3>
            <p class="hint" style="margin:0">Agrega tu número (+593...) para enviarte tus recordatorios automáticos de publicación.</p>
            <label>
              <span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon("WhatsApp Business", 18)} Tu WhatsApp</span>
              <input type="tel" id="mn-wa" placeholder="Ej. 0991234567" value="${escapeHtml(b.socialLinks?.whatsapp || "")}">
            </label>
          </div>
        </div>
      </section>
    `;
  }

  function hasCompetitorAnalysisAccess() {
    if (state?.session?.role === "admin") return true;
    const planId = String(state?.subscription || "Gratis").trim();
    if (["Pro", "Emprendedor", "Premium"].includes(planId)) return true;
    const price = getPlanPrice(planId);
    return price >= 10;
  }

  function buildCompetitorFallbackResult(compItems) {
    const b = state.business || {};
    const niche = b.type === "Otro emprendimiento" && b.customType ? b.customType : (b.type || "tu negocio");
    const loc = b.location || "tu zona";
    const ch = b.bookingChannel || "WhatsApp";
    const active = compItems.filter((c) => c.handle);
    const noteMap = {
      "Pocas publicaciones educativas": "explica cuidados, errores comunes y cómo elegir el mejor servicio",
      "Solo promociones": "combina ofertas con resultados reales, proceso paso a paso y testimonios",
      "No muestran detrás de cámaras": "muestra tu higiene, preparación y atención cercana en cabina o estudio",
      "No responden rápido por WhatsApp": `responde precios y horarios claros con botón directo a ${ch}`,
      "Poca constancia": "mantén publicaciones regulares 3 veces por semana usando tu calendario",
      "Poca calidad visual": "graba con luz natural en primeros planos mostrando textura y acabado real"
    };
    const gaps = active.length
      ? active.map((c) => `Frente a ${c.handle} (${c.network} · ${c.observation.toLowerCase()}): ${noteMap[c.observation] || "diferénciate con contenido educativo y cercano"}.`)
      : [
          `Muchas cuentas de ${niche.toLowerCase()} en ${loc} publican solo fotos finales sin explicar beneficios ni cuidados.`,
          "Pocas muestran el paso a paso higiénico o la experiencia real de atención al cliente.",
          `Falta llamado claro a reservar cupos por ${ch} en las historias y descripciones.`
        ];
    const advantages = [
      `Posiciona a ${b.name || "tu marca"} como especialista confiable en ${loc} con consejos breves antes de vender.`,
      `Cierra más reservas destacando respuesta rápida y cupos de la semana vía ${ch}.`
    ];
    const ideas = [
      {
        title: `Lo que nadie te cuenta de ${niche.toLowerCase()}`.slice(0, 42),
        format: "Reel",
        network: b.networks?.[0] || "Instagram",
        idea: `Responde una duda frecuente que tus competidores ignoran sobre ${niche.toLowerCase()} para posicionarte como experta.`,
        titulo: `3 errores comunes al elegir ${niche.toLowerCase()} en ${loc}`,
        copy: `No elijas solo por precio: conoce qué debes revisar antes de tu cita en ${b.name || "nuestro estudio"}.`,
        cta: `Escríbenos por ${ch} y te asesoramos sin compromiso.`,
        guion: [
          "Escena 1 (0–3 s): Toma directa a cámara o primer plano mostrando un error común del servicio.",
          "Escena 2 (3–12 s): Explica en 2 pasos cómo lo trabajamos de forma segura y duradera.",
          `Escena 3 (12–18 s): Muestra el resultado final e invita a agendar por ${ch}.`
        ],
        hashtags: localHashtagPack(b)
      },
      {
        title: "Detrás de cámaras: higiene y proceso",
        format: "Historia",
        network: "Instagram",
        idea: "Muestra la preparación real de herramientas y espacio para generar confianza frente a cuentas que solo suben promociones.",
        titulo: "Así preparamos tu espacio antes de que llegues",
        copy: "Cada detalle cuenta para que disfrutes un servicio seguro, cómodo y con acabados de calidad.",
        cta: `Separa tu turno de esta semana por ${ch}.`,
        guion: [
          "Escena 1 (0–3 s): Plano rápido preparando materiales y desinfección.",
          "Escena 2 (3–10 s): Muestra detalle del proceso y atención personalizada.",
          "Escena 3 (10–15 s): Sticker o enlace directo para reservar tu hora."
        ],
        hashtags: localHashtagPack(b)
      },
      {
        title: "Antes y después con historia real",
        format: "Carrusel",
        network: b.networks?.includes("TikTok") ? "TikTok" : "Instagram",
        idea: "Explica qué necesitaba la clienta, qué técnica aplicaste y cuánto dura el resultado.",
        titulo: "Transformación real: qué hicimos y por qué dura más",
        copy: `Resultados pensados para durar y cuidar tu imagen en ${loc}. Desliza para ver el cambio completo.`,
        cta: `Envíanos mensaje por ${ch} para cotizar tu servicio.`,
        guion: [
          "Escena 1 (0–3 s): Foto o clip del antes con texto grande del problema inicial.",
          "Escena 2 (3–12 s): Explicación breve de la técnica aplicada y beneficios.",
          `Escena 3 (12–18 s): Resultado final + cupos disponibles por ${ch}.`
        ],
        hashtags: localHashtagPack(b)
      }
    ];
    return {
      summary: `Oportunidad clave en ${loc}: mientras la competencia se enfoca en publicar promociones aisladas, ${b.name || "tu negocio"} puede liderar combinando educación práctica, detrás de cámaras y reserva rápida por ${ch}.`,
      gaps,
      advantages,
      ideas
    };
  }

  function addCustomIdeaToCalendar(item) {
    const plan = getActivePlan();
    const usedDays = new Set(plan.posts.map((p) => p.day));
    let targetDay = plan.todayDay || 3;
    while (usedDays.has(targetDay) && targetDay < plan.daysInMonth) targetDay++;
    const newPost = {
      id: `idea_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      day: targetDay,
      weekday: getWeekdayName(plan, targetDay),
      title: String(item.title || "Nueva idea").slice(0, 44),
      format: item.format || "Reel",
      network: item.network || state.business.networks?.[0] || "Instagram",
      line: item.line || "Competencia",
      objective: item.objective || "Diferenciarse y atraer clientas",
      status: "Pendiente",
      metricsRegistered: false,
      metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
      content: {
        idea: String(item.idea || item.title || ""),
        titulo: String(item.titulo || item.title || ""),
        copy: String(item.copy || ""),
        cta: String(item.cta || `Agenda tu cita por ${state.business.bookingChannel || "WhatsApp"}.`),
        guion: Array.isArray(item.guion) && item.guion.length ? item.guion.map(String) : [
          `Escena 1 (0–3 s): ${item.titulo || item.title}`,
          `Escena 2 (3–12 s): ${item.idea || ""}`,
          `Escena 3 (12–18 s): ${item.cta || "Agenda por WhatsApp"}`
        ],
        hashtags: String(item.hashtags || localHashtagPack(state.business))
      }
    };
    plan.posts = plan.posts.filter((p) => p.day !== targetDay);
    plan.posts.push(newPost);
    state.ui.selectedDay = targetDay;
    state.ui.activePostId = newPost.id;
    saveState();
    return { targetDay, newPost };
  }

  function renderCompetencia() {
    const b = state.business || {};
    const d = state.diagnosis || {};
    const hasAccess = hasCompetitorAnalysisAccess();

    if (!b.profileCompleted || !b.name || !b.type) {
      return `
        <div class="top"><div><p class="eyebrow">Análisis de competencia</p><h1>Primero completa tu perfil</h1></div></div>
        <section class="bt-onboard-hero">
          <div style="max-width:600px">
            <h2>Aún no conocemos tu negocio</h2>
            <p class="lead">Completa tu perfil con el nombre y rubro de tu emprendimiento para analizar competidores reales de tu sector.</p>
            <div style="margin-top:14px"><button type="button" class="cta" data-nav="mi-negocio">Ir a Mi perfil →</button></div>
          </div>
        </section>
      `;
    }

    if (!hasAccess) {
      return `
        <div class="top">
          <div>
            <p class="eyebrow">Beneficio del plan Emprendedor</p>
            <h1>Análisis de competencia con IA</h1>
          </div>
        </div>
        <section class="card comp-lock-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <span class="chip reel">✨ Disponible desde Plan Emprendedor ($10/mes)</span>
            <span class="hint">Tu plan actual: <b>${escapeHtml(displayPlanName(state.subscription || "Gratis"))}</b></span>
          </div>
          <h2 style="margin:8px 0 4px">Detecta qué descuida tu competencia y gana más clientas</h2>
          <p class="lead">Registra hasta 3 cuentas similares de tu zona, analiza sus debilidades frente a tu rubro con Gemini IA y convierte sus brechas en <b>ideas listas para tu calendario</b>.</p>
          <div class="grid3" style="margin-top:6px">
            <div class="idea"><b>1. Compara 3 cuentas</b><br><span class="hint">Anota su @usuario, red social, punto débil y lo que mejor les funciona.</span></div>
            <div class="idea"><b>2. Diagnóstico con IA</b><br><span class="hint">Brechas reales detectadas y ángulos ganadores para diferenciarte en ${escapeHtml(b.location || "tu ciudad")}.</span></div>
            <div class="idea"><b>3. Ideas al calendario</b><br><span class="hint">3 publicaciones listas con guion, copy y botón directo para añadir al mes.</span></div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">
            <button type="button" class="cta" data-nav="planes">✨ Activar Plan Emprendedor ($10/mes) →</button>
            <button type="button" class="cta ghost" data-strat-subtab="estrategia">Volver a Mi Estrategia</button>
          </div>
        </section>
      `;
    }

    const comps = d.competitors || ["", "", ""];
    const nets = d.competitorNetworks || ["Instagram", "Instagram", "TikTok"];
    const notes = d.competitorNotes || ["Pocas publicaciones educativas", "Solo promociones", "No muestran detrás de cámaras"];
    const strengths = d.competitorStrengths || ["", "", ""];
    const insights = Array.isArray(d.competitorInsights) ? d.competitorInsights : [];
    const advantages = Array.isArray(d.competitorAdvantages) ? d.competitorAdvantages : [];
    const compPosts = Array.isArray(d.competitorPosts) ? d.competitorPosts : [];
    const nicheLabel = b.type === "Otro emprendimiento" && b.customType ? b.customType : (b.type || "belleza");
    const savedCompCount = comps.filter((c) => String(c || "").trim()).length;
    const obsOptions = [
      "Pocas publicaciones educativas",
      "Solo promociones",
      "No muestran detrás de cámaras",
      "No responden rápido por WhatsApp",
      "Poca constancia",
      "Poca calidad visual"
    ];

    const heroIcoSvg = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="m15.5 8.5 4-4"/><path d="M16 4h4v4"/></svg>`;
    const gapIcoSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`;
    const crownIcoSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1.9L12 16l-1.9-5.1L5 10l5.1-.9z"/></svg>`;
    const checkSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

    return `
      <section class="comp-hero">
        <div class="comp-hero-main">
          <div class="comp-hero-ico" aria-hidden="true">${heroIcoSvg}</div>
          <div class="comp-hero-copy">
            <span class="comp-eyebrow-pill">✦ Inteligencia de mercado · Plan ${escapeHtml(displayPlanName(state.subscription))}</span>
            <h2>Destaca frente a tu competencia en ${escapeHtml(b.location || "tu ciudad")}</h2>
            <p>Analizamos lo que suele descuidar el sector de <b>${escapeHtml(nicheLabel)}</b> y te entregamos ángulos ganadores con <b>3 ideas listas para tu calendario</b>.</p>
          </div>
          <div class="comp-hero-act">
            <button class="cta" type="button" id="btn-analyze-comp-ai">✨ Analizar mi mercado en 1 clic</button>
            <span class="comp-fast-note">⚡ Listo en segundos · Sin llenar formularios</span>
          </div>
        </div>

        <div class="comp-hero-foot">
          <details class="comp-optional">
            <summary>+ Comparar cuentas específicas (opcional · ${savedCompCount}/3)</summary>
            <div class="comp-grid" style="margin-top:14px">
              ${[0, 1, 2].map((i) => `
                <div class="comp-card">
                  <div class="row">
                    <b>Competidor ${i + 1}</b>
                    <span class="chip ${i === 0 ? "reel" : (i === 1 ? "car" : "his")}">Opcional</span>
                  </div>
                  <label class="f">@usuario o nombre del negocio
                    <input type="text" id="comp-${i + 1}" placeholder="Ej. @estudio.vecino" value="${escapeHtml(comps[i] || "")}">
                  </label>
                  <label class="f">Red principal
                    <select id="comp-net-${i + 1}">
                      ${["Instagram", "TikTok", "Facebook"].map((rn) => `<option value="${rn}" ${(nets[i] || "Instagram") === rn ? "selected" : ""}>${rn}</option>`).join("")}
                    </select>
                  </label>
                  <label class="f">Debilidad observada
                    <select id="comp-note-${i + 1}">
                      ${obsOptions.map((opt) => `<option value="${opt}" ${(notes[i] || obsOptions[0]) === opt ? "selected" : ""}>${opt}</option>`).join("")}
                    </select>
                  </label>
                  <label class="f">¿Qué les funciona bien? (opcional)
                    <input type="text" id="comp-str-${i + 1}" placeholder="Ej. Buenas fotos de antes/después" value="${escapeHtml(strengths[i] || "")}">
                  </label>
                </div>
              `).join("")}
            </div>
          </details>
          <span class="comp-privacy-note">Por privacidad de Meta y TikTok no leemos métricas ajenas automáticamente.</span>
        </div>
      </section>

      <section class="cols">
        <div class="card comp-panel-card">
          <div class="comp-panel-head">
            <span class="comp-head-ico violet" aria-hidden="true">${gapIcoSvg}</span>
            <div>
              <p class="eyebrow" style="margin-bottom:2px">Diagnóstico estratégico</p>
              <h3 style="margin:0">Brechas detectadas</h3>
            </div>
          </div>
          ${d.competitorSummary ? `<div class="comp-focus-quote"><b>Enfoque recomendado:</b> ${escapeHtml(d.competitorSummary)}</div>` : ""}
          <div class="comp-list">
            ${insights.length
              ? insights.map((ins, i) => `
                <div class="comp-gap-item">
                  <span class="comp-num-badge">${String(i + 1).padStart(2, "0")}</span>
                  <span>${escapeHtml(ins)}</span>
                </div>
              `).join("")
              : `<div class="comp-empty-mini">Pulsa <b>✨ Analizar mi mercado en 1 clic</b> arriba para descubrir qué está descuidando tu competencia en ${escapeHtml(b.location || "tu ciudad")}.</div>`}
          </div>
        </div>

        <div class="card comp-panel-card">
          <div class="comp-panel-head">
            <span class="comp-head-ico rose" aria-hidden="true">${crownIcoSvg}</span>
            <div>
              <p class="eyebrow" style="margin-bottom:2px">Cómo ganar frente a ellos</p>
              <h3 style="margin:0">Ángulos de diferenciación</h3>
            </div>
          </div>
          <div class="comp-list">
            ${advantages.length
              ? advantages.map((adv) => `
                <div class="comp-adv-item">
                  <span class="comp-adv-check" aria-hidden="true">${checkSvg}</span>
                  <span>${escapeHtml(adv)}</span>
                </div>
              `).join("")
              : `<div class="comp-empty-mini">Aquí verás tus ventajas competitivas listas para atraer más clientas frente a otros negocios de tu zona.</div>`}
          </div>
        </div>
      </section>

      <section class="card comp-ideas-wrap">
        <div class="row">
          <div>
            <p class="eyebrow" style="margin-bottom:4px">Acción directa al calendario</p>
            <h3 style="margin:0">Ideas listas para superar a tu competencia</h3>
          </div>
          <span class="chip reel">${compPosts.length} sugerencias</span>
        </div>
        ${compPosts.length ? `
          <div class="grid3" style="margin-top:0">
            ${compPosts.map((cp, idx) => `
              <div class="comp-idea-card">
                <div class="row" style="gap:8px">
                  <span class="chip ${formatChipClass(cp.format || "Reel")}">${escapeHtml(cp.format || "Reel")} · ${escapeHtml(cp.network || "Instagram")}</span>
                  <button type="button" class="comp-btn-cal" data-add-comp-post="${idx}">+ Al calendario</button>
                </div>
                <b class="comp-idea-title">${escapeHtml(cp.title || "Publicación estratégica")}</b>
                <p class="hint" style="margin:0;line-height:1.45">${escapeHtml(cp.idea || "")}</p>
                <div class="comp-gancho-box"><b>Gancho:</b> ${escapeHtml(cp.titulo || "")}</div>
              </div>
            `).join("")}
          </div>
        ` : `
          <div class="comp-empty-box">
            <p style="margin:0 0 12px">Genera en segundos 3 publicaciones con guion y gancho listas para sumar a tu mes.</p>
            <button type="button" class="cta sm btn-comp-empty-run">✨ Analizar mi mercado en 1 clic</button>
          </div>
        `}
      </section>
    `;
  }

  function renderDiagnostico() {
    const d = state.diagnosis;
    const sections = [
      { key: "caracteristicas", title: "Características del negocio" },
      { key: "publico", title: "Público objetivo" },
      { key: "necesidades", title: "Necesidades de comunicación" },
      { key: "diferenciadores", title: "Diferenciadores" },
      { key: "oportunidades", title: "Oportunidades de contenido" }
    ];

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Diagnóstico del negocio</p>
          <h1>Así es tu emprendimiento</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-reanalyze">Volver a analizar</button>
          <button class="cta" type="button" data-nav="estrategia">Ver estrategia</button>
        </div>
      </div>
      <p class="lead" style="margin-top:-16px">Resultado del análisis de la IA con los datos de tu negocio. Haz clic en cualquier punto para editarlo.</p>
      <section class="grid3">
        ${sections.map((sec) => `
          <div class="card">
            <h3>${sec.title}</h3>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${d[sec.key].map((item, idx) => {
                const editId = `${sec.key}:${idx}`;
                if (state.ui.editingDiagnosisKey === editId) {
                  return `
                    <div class="inline-edit">
                      <input type="text" id="diag-edit-input" value="${escapeHtml(item)}">
                      <div class="acts">
                        <button type="button" class="cta sm" id="diag-save-btn">Guardar</button>
                        <button type="button" class="cta ghost sm" id="diag-cancel-btn">Cancelar</button>
                      </div>
                    </div>
                  `;
                }
                return `<div class="idea interactive" data-diag-edit="${editId}" title="Clic para editar">${escapeHtml(item)}</div>`;
              }).join("")}
              <button type="button" class="small-link" data-diag-add="${sec.key}">+ Agregar punto</button>
            </div>
          </div>
        `).join("")}
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:14px">
        <div class="row">
          <div>
            <h3 style="margin:0">Análisis de competencia</h3>
            <p class="lead" style="margin-top:4px">Gestiona tus competidores locales con Gemini AI y convierte oportunidades en publicaciones reales desde la pestaña dedicada.</p>
          </div>
          <button type="button" class="cta sm" data-strat-subtab="competencia">Abrir Análisis de competencia →</button>
        </div>
        ${(d.competitorInsights && d.competitorInsights.length) ? `
          <div style="display:flex;flex-direction:column;gap:8px">
            ${d.competitorInsights.slice(0, 2).map((ins) => `<div class="idea">${escapeHtml(ins)}</div>`).join("")}
          </div>
        ` : ""}
      </section>
    `;
  }

  function renderEstrategia() {
    const b = state.business;
    if (!b.profileCompleted || !b.name || !b.type) {
      return `
        <div class="top"><div><p class="eyebrow">Mi estrategia</p><h1>Primero completa tu perfil</h1></div></div>
        <section class="bt-onboard-hero">
          <div style="max-width:600px">
            <h2>Aún no conocemos tu negocio</h2>
            <p class="lead">Completa tu perfil con el nombre y rubro de tu emprendimiento para generar tu mezcla recomendada y tus líneas temáticas.</p>
            <div style="margin-top:14px"><button type="button" class="cta" data-nav="mi-negocio">Ir a Mi perfil →</button></div>
          </div>
        </section>
      `;
    }
    const mix = computeStrategyMix(b);
    const trends = getTrendAlertsForBusiness(b);
    const expandedId = state.ui.expandedLineId || null;
    const smartRecs = getNicheProfile(b.type).recommendations;

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Plan de contenido estratégico</p>
          <h1>Mi estrategia inteligente</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-regen-strategy">Recalcular mezcla IA</button>
          <button class="cta" type="button" id="btn-strat-gen-cal">Generar calendario</button>
        </div>
      </div>

      <section class="bento-grid">
        <div class="card bento-span-7">
          <div class="row">
            <div>
              <p class="eyebrow" style="margin-bottom:4px">Mezcla recomendada</p>
              <h3 style="margin:0">${escapeHtml(mix.label)}</h3>
            </div>
            <span class="chip reel">${escapeHtml(b.monthlyGoal)}</span>
          </div>
          <div class="bt-donut-wrap" style="margin:16px 0 6px">
            <div class="bt-donut bt-donut-anim" style="--edu:${mix.education}%;--soc:${mix.education + mix.socialProof}%;background:conic-gradient(#6F4CE0 0 ${mix.education}%, #E5A6C5 ${mix.education}% ${mix.education + mix.socialProof}%, #F2D8CA ${mix.education + mix.socialProof}% 100%)">
              <div class="bt-donut-hole">
                <b style="font-size:13px;letter-spacing:-0.02em">${mix.education}/${mix.socialProof}/${mix.sales}</b>
                <span>Mezcla</span>
              </div>
            </div>
            <div class="bt-why-grid" style="flex:1;margin-top:0">
              <div class="bt-why-box bt-why-box-anim">
                <span class="chip car" style="align-self:flex-start">${mix.education}% Educación</span>
                <span class="hint">${escapeHtml(mix.eduDesc || "Tips breves antes de vender.")}</span>
              </div>
              <div class="bt-why-box bt-why-box-anim">
                <span class="chip his" style="align-self:flex-start">${mix.socialProof}% Prueba social</span>
                <span class="hint">${escapeHtml(mix.proofDesc || "Antes/después que dan confianza.")}</span>
              </div>
              <div class="bt-why-box bt-why-box-anim">
                <span class="chip reel" style="align-self:flex-start">${mix.sales}% Conversión</span>
                <span class="hint">${escapeHtml(mix.salesDesc || "Cupos con llamado a WhatsApp.")}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="card bento-span-5" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
          <div>
            <div class="row">
              <p class="eyebrow" style="margin:0">Perfil y diagnóstico</p>
              <div style="display:flex;gap:10px;align-items:center">
                <button type="button" class="small-link" data-strat-subtab="competencia">Competencia →</button>
                <button type="button" class="small-link" data-strat-jump="diagnostico">Editar →</button>
              </div>
            </div>
            <h3 style="margin:6px 0 8px">${escapeHtml(b.name)}</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="chip car">${escapeHtml(b.type)}</span>
              <span class="chip his">${escapeHtml(b.priceTier || "Medio")}</span>
              <span class="chip reel">${escapeHtml(b.bookingChannel || "WhatsApp")}</span>
            </div>
            <p class="hint" style="margin:10px 0 0">${escapeHtml((state.diagnosis?.competitorInsights || ["Pocas muestran proceso y educación"])[0])}</p>
          </div>
          <div>
            <span class="lbl" style="font-size:11px">Tono activo</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
              ${BRAND_TONES.map((t) => `
                <button type="button" class="chip-btn strat-tone ${b.tones.includes(t) ? "on" : ""}" style="padding:5px 12px;font-size:12px" data-tone="${escapeHtml(t)}">${escapeHtml(t)}</button>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="card bento-span-7">
          <div class="row" style="margin-bottom:12px">
            <div>
              <p class="eyebrow" style="margin-bottom:4px">Líneas temáticas</p>
              <h3 style="margin:0">Temas activos</h3>
            </div>
            <button type="button" class="small-link" id="btn-add-line-bento">+ Agregar línea</button>
          </div>
          <div class="bento-lines-grid">
            ${state.thematicLines.map((line) => {
              const isOpen = expandedId === line.id;
              return `
                <div class="bento-line-chip ${line.active ? "sel" : ""}">
                  <div class="bento-line-top">
                    <span class="chip ${line.pilar === "Educativo" ? "car" : line.pilar === "Comercial" ? "his" : "reel"}">${escapeHtml(line.pilar)}</span>
                    <button class="sw ${line.active ? "on" : ""}" type="button" data-toggle-line="${line.id}" aria-label="Usar esta línea"></button>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer" data-bento-expand="${line.id}">
                    <div>
                      <b style="font-size:15px">${escapeHtml(line.title)}</b>
                      <span class="hint" style="display:block">Frecuencia: ${escapeHtml(line.frequency)}</span>
                    </div>
                    <span class="small-link">${isOpen ? "Ocultar ▲" : "Detalles ▼"}</span>
                  </div>
                  ${isOpen ? `
                    <div class="bento-line-detail">
                      <span><b>Ejemplo:</b> ${escapeHtml(line.example)}</span>
                      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
                        <button type="button" class="small-link" data-ideas-line="${line.id}">Ver ideas listas</button>
                        <button type="button" class="small-link" data-edit-line="${line.id}">Editar</button>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="card bento-span-5" style="display:flex;flex-direction:column;gap:12px">
          <div>
            <p class="eyebrow" style="margin-bottom:4px">Tendencias y qué publicar</p>
            <h3 style="margin:0">Oportunidades de esta semana</h3>
          </div>
          ${trends.slice(0, 2).map((tr, idx) => `
            <div class="idea" style="display:flex;flex-direction:column;gap:4px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span class="chip ${idx === 0 ? "reel" : "car"}">${escapeHtml(tr.tag)}</span>
                <button type="button" class="small-link" data-use-trend="${idx}">+ Al calendario</button>
              </div>
              <b style="font-size:13.5px">${escapeHtml(tr.title)}</b>
            </div>
          `).join("")}
          ${smartRecs.map((rec, idx) => `
            <div class="bt-rec-card" style="padding:12px">
              <div class="row">
                <span class="chip his">${escapeHtml(rec.tag)}</span>
                <button type="button" class="small-link" data-strat-to-copilot="${idx}">Crear →</button>
              </div>
              <b style="font-size:13.5px">${escapeHtml(rec.what)}</b>
              <span class="hint">${escapeHtml(rec.why)} · ${escapeHtml(rec.outcome)}</span>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderLineas() {
    const activeFormats = state.business.preferredFormats;
    const activeTones = state.business.tones;
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Líneas temáticas</p>
          <h1>Sobre qué vas a publicar</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-add-line">Agregar línea</button>
          <button class="cta" type="button" id="btn-lines-gen-cal">Generar calendario</button>
        </div>
      </div>
      <p class="lead" style="margin-top:-16px">Activa las líneas que quieres usar. La IA reparte tus publicaciones entre las activas; tú decides qué se queda. Recomendación: programa las promociones al final del mes, después del contenido educativo y de confianza.</p>
      <section class="lgrid">
        ${state.thematicLines.map((line) => `
          <div class="lc ${line.active ? "sel" : ""}">
            <div class="lh">
              <h3>${escapeHtml(line.title)}</h3>
              <button class="sw ${line.active ? "on" : ""}" type="button" data-toggle-line="${line.id}" aria-label="Usar esta línea"></button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="chip his">Pilar: ${escapeHtml(line.pilar)}</span>
              ${line.formats.map((f) => `<span class="chip ${formatChipClass(f)}">${escapeHtml(f)}</span>`).join("")}
            </div>
            <p><b>Ejemplo de idea:</b> ${escapeHtml(line.example)}</p>
            <div class="kv"><span>Frecuencia sugerida</span><span>${escapeHtml(line.frequency)}</span></div>
            <div class="acts">
              <button class="cta ghost sm" type="button" data-edit-line="${line.id}">Editar</button>
              <button class="cta ghost sm" type="button" data-ideas-line="${line.id}">Ver ideas</button>
            </div>
          </div>
        `).join("")}
      </section>
      <section class="card">
        <h3>Formatos y tono</h3>
        <p class="lead">Se aplican a todas las líneas activas. Puedes cambiarlos en cada línea.</p>
        <div class="grid3">
          <div>
            <span class="lbl">Formatos visuales</span>
            <div class="filters" style="margin-top:8px">
              ${VISUAL_FORMATS.map((f) => `
                <button class="f line-fmt ${activeFormats.includes(f) ? "on" : ""}" type="button" data-fmt="${escapeHtml(f)}">${escapeHtml(f)}</button>
              `).join("")}
            </div>
          </div>
          <div>
            <span class="lbl">Tono de tu marca</span>
            <div class="filters" style="margin-top:8px">
              ${BRAND_TONES.map((t) => `
                <button class="f line-tone ${activeTones.includes(t) ? "on" : ""}" type="button" data-tone="${escapeHtml(t)}">${escapeHtml(t)}</button>
              `).join("")}
            </div>
          </div>
          <label>Publicaciones por semana
            <select id="select-posts-per-week">
              <option value="2" ${state.business.postsPerWeek === 2 ? "selected" : ""}>2 publicaciones</option>
              <option value="3" ${state.business.postsPerWeek === 3 ? "selected" : ""}>3 publicaciones</option>
              <option value="4" ${state.business.postsPerWeek === 4 ? "selected" : ""}>4 publicaciones</option>
            </select>
          </label>
        </div>
      </section>
    `;
  }

  function renderCalendario() {
    const plan = getActivePlan();
    if (!state.business.profileCompleted || !plan.posts.length) {
      return `
        <div class="top"><div><p class="eyebrow">Calendario editorial</p><h1>Tu calendario está listo para crearse</h1></div></div>
        <section class="bt-onboard-hero">
          <div style="max-width:600px">
            <h2>Completa tu perfil para generar tus publicaciones</h2>
            <p class="lead">Aún no tienes publicaciones programadas. Cuéntanos sobre tu negocio en Mi perfil para armar tu calendario mensual personalizado.</p>
            <div style="margin-top:14px"><button type="button" class="cta" data-nav="mi-negocio">Ir a Mi perfil →</button></div>
          </div>
        </section>
      `;
    }
    ensurePlanCategoriesAndSeasonal(plan);
    const imgMap = getPlanPostImageMap(plan, state.business);
    const filter = state.ui.calendarFilter || "Todas";
    const showFullMonth = !!state.ui.showFullMonthCal;
    const showHeatmap = !!state.ui.showHeatmapView;
    const selectedDay = state.ui.selectedDay || plan.todayDay || 1;
    const selectedPost = plan.posts.find((p) => p.day === selectedDay);
    const streak = detectSalesStreak(plan);
    const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
    const catCounts = {
      Todas: plan.posts.length,
      Reel: plan.posts.filter((p) => canonicalCalFormat(p.format) === "Reel").length,
      Carrusel: plan.posts.filter((p) => canonicalCalFormat(p.format) === "Carrusel").length,
      Historia: plan.posts.filter((p) => canonicalCalFormat(p.format) === "Historia").length,
      Foto: plan.posts.filter((p) => canonicalCalFormat(p.format) === "Foto").length
    };

    const cells = [];
    for (let i = 0; i < (plan.startOffset || 0); i++) {
      cells.push(`<div class="c e"></div>`);
    }
    for (let day = 1; day <= plan.daysInMonth; day++) {
      const post = plan.posts.find((p) => p.day === day);
      const isToday = day === plan.todayDay;
      const isSelected = day === selectedDay;
      const matchesFilter = !post || filter === "Todas" || canonicalCalFormat(post.format) === filter;
      const cls = ["c"];
      if (!post) cls.push("empty");
      if (isToday) cls.push("hoy");
      if (isSelected) cls.push("sel");
      if (post && !matchesFilter) cls.push("dimmed");

      if (post) {
        const wf = getPostWorkflowStatus(post);
        cells.push(`
          <button type="button" class="${cls.join(" ")}" data-cal-day="${day}" draggable="true" data-cal-post-id="${escapeHtml(post.id)}" title="Arrastra a otro día para reorganizar">
            <b>${day}</b>
            <span>${escapeHtml(post.title)}</span>
            <div class="cal-meta">
              <span class="chip ${formatChipClass(post.format)}">${escapeHtml(post.format)}</span>
              ${renderSocialIcon(post.network, 15)}
            </div>
            <span class="cal-wf-txt">${escapeHtml(wf.label)}${isToday ? " · Hoy" : ""}</span>
          </button>
        `);
      } else {
        cells.push(`
          <button type="button" class="${cls.join(" ")}" data-cal-day="${day}">
            <b class="cal-empty-day">${day}</b>
          </button>
        `);
      }
    }

    const weeklyFiltered = plan.posts
      .slice()
      .sort((a, b) => a.day - b.day)
      .filter((p) => filter === "Todas" || canonicalCalFormat(p.format) === filter);
    const selWeekday = getWeekdayName(plan, selectedDay);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Planificación visual · Instagram y TikTok</p>
          <h1>${escapeHtml(plan.monthLabel)}</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button type="button" class="cta ghost sm" id="btn-cal-ics-month">📆 Agregar mes a Calendar</button>
          <button type="button" class="cta ghost sm" id="btn-cal-toggle-month">${showFullMonth ? "← Vista con portadas" : "📅 Ver mes completo"}</button>
          <button type="button" class="cta ${showHeatmap ? "" : "ghost"} sm" id="btn-cal-toggle-heatmap">${showHeatmap ? "← Volver al calendario" : "⏰ Mejores horarios"}</button>
          <button class="cta ghost sm" type="button" id="btn-cal-regen">Regenerar</button>
          <button class="cta sm" type="button" id="btn-cal-export">Exportar</button>
        </div>
      </div>
      ${showHeatmap ? (() => {
        const hmNet = state.ui.heatmapNet || "Instagram";
        const hm = getHeatmapProfile(hmNet);
        const selSlot = state.ui.selectedPeakSlot || `${hm.best.day}|${hm.best.hour}`;
        const [selHmDay, selHmHour] = selSlot.split("|");
        const orderedPosts = plan.posts.slice().sort((a, b) => a.day - b.day);
        const targetPost = orderedPosts.find((p) => p.day === selectedDay) || orderedPosts[0];
        return `
          <section class="card hm-wrap">
            <div class="admin-toolbar" style="margin-bottom:0">
              <div>
                <h3 style="margin:0">Mejores horarios para publicar</h3>
                <p class="hint" style="margin:4px 0 0">Los tonos más oscuros indican mayor actividad estimada de tu audiencia (${escapeHtml(hmNet)}). Toca un horario para seleccionarlo.</p>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <div class="filters" style="margin:0">
                  ${["Instagram", "TikTok", "Facebook"].map((net) => `
                    <button type="button" class="f ${hmNet === net ? "on" : ""}" data-hm-net="${net}">${net}</button>
                  `).join("")}
                </div>
                <div class="hm-legend">
                  <span>Menor</span>
                  <span class="hm-sw hm-lv-1"></span>
                  <span class="hm-sw hm-lv-2"></span>
                  <span class="hm-sw hm-lv-3"></span>
                  <span class="hm-sw hm-lv-4"></span>
                  <span class="hm-sw hm-lv-5"></span>
                  <span>Óptimo</span>
                </div>
              </div>
            </div>
            <div class="hm-grid">
              <div class="hm-dh">Hora</div>
              ${hm.days.map((d) => `<div class="hm-dh">${d}</div>`).join("")}
              ${hm.rows.map((row) => `
                <div class="hm-hr">${row.hour}</div>
                ${row.slots.map((s) => {
                  const key = `${s.day}|${s.hour}`;
                  return `<button type="button" class="hm-cell hm-lv-${s.lv} ${selSlot === key ? "sel" : ""}" data-hm-slot="${key}" title="${s.day} ${s.hour} · ${s.score}% afinidad">${s.score}%</button>`;
                }).join("")}
              `).join("")}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
              <span class="hint">Horario recomendado seleccionado: <b>${escapeHtml(selHmDay)} a las ${escapeHtml(selHmHour)}</b> en <b>${escapeHtml(hmNet)}</b> (pico máximo: ${hm.best.day} ${hm.best.hour} · ${hm.best.score}%).</span>
              ${targetPost ? `
                <div class="acts">
                  <select id="hm-target-day" style="height:38px;width:100%;max-width:260px">
                    ${orderedPosts.map((p) => `<option value="${p.day}" ${p.day === targetPost.day ? "selected" : ""}>${p.day} ${escapeHtml(plan.shortMonth)} · ${escapeHtml(p.title)}</option>`).join("")}
                  </select>
                  <button type="button" class="cta sm" id="btn-hm-apply-time" data-hm-hour="${escapeHtml(selHmHour)}" data-hm-net="${escapeHtml(hmNet)}">Aplicar ${escapeHtml(selHmHour)}</button>
                </div>
              ` : ""}
            </div>
          </section>
        `;
      })() : `
      ${streak ? `
        <div class="alert-sat">
          <span><b>Cuidado, corres el riesgo de saturar a tu audiencia.</b> Tienes 3 contenidos de venta seguidos (días ${streak.map((x) => x.day).join(", ")}). Te sugerimos un contenido educativo aquí.</span>
          <button type="button" class="cta sm" id="btn-cal-fix-streak" data-fix-post="${escapeHtml(streak[2].id)}">Cambiar día ${streak[2].day} a Educativo</button>
        </div>
      ` : ""}
        <div class="filters">
          ${[
            { id: "Todas", label: `Todas (${catCounts.Todas})` },
            { id: "Reel", label: `Reel (${catCounts.Reel})` },
            { id: "Carrusel", label: `Carrusel (${catCounts.Carrusel})` },
            { id: "Historia", label: `Historia (${catCounts.Historia})` },
            { id: "Foto", label: `Post / Foto (${catCounts.Foto})` }
          ].map((f) => `
            <button class="f cal-filter ${filter === f.id ? "on" : ""}" type="button" data-cal-filter="${f.id}">${f.label}</button>
          `).join("")}
        </div>

        ${!showFullMonth ? `
          <section class="bt-week-cal-grid">
            ${weeklyFiltered.length ? weeklyFiltered.map((p, idx) => {
              const wf = getPostWorkflowStatus(p);
              const img = p.customImage || imgMap[p.id] || getBeautyImageForPost(p, state.business, idx);
              const hr = p.scheduledTime || "19:00";
              return `
                <article class="bt-post-card" style="${p.day === selectedDay ? "border-color:#6F4CE0;" : ""}" data-cal-day="${p.day}">
                  <div class="bt-post-cover">
                    <img src="${img}" alt="${escapeHtml(p.title)}">
                    <span class="bt-net-badge">${renderSocialIcon(p.network, 14)} ${escapeHtml(p.network)}</span>
                    <span class="bt-status-pill ${wf.cls}">${escapeHtml(wf.label)}</span>
                  </div>
                  <div class="bt-post-body">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                      <span class="hint" style="font-weight:700">${escapeHtml(getShortWeekday(p.weekday || getWeekdayName(plan, p.day)))} ${p.day} ${escapeHtml(plan.shortMonth)} · ${escapeHtml(hr)}</span>
                      <span class="chip ${formatChipClass(p.format)}">${escapeHtml(p.format === "Foto" ? "Post / Foto" : p.format)}</span>
                    </div>
                    <b>${escapeHtml(p.title)}</b>
                    <span class="hint">${escapeHtml(p.seasonTag || p.trendTag || p.line)}</span>
                  <div class="acts" style="margin-top:6px">
                    <button type="button" class="cta ghost sm" data-cal-cycle-wf="${escapeHtml(p.id)}">Estado</button>
                    <button type="button" class="cta ghost sm" data-cal-ics="${escapeHtml(p.id)}" title="Agregar recordatorio a Google/Apple Calendar">📆</button>
                    <button type="button" class="cta sm" data-open-post-cal="${escapeHtml(p.id)}">Editar</button>
                  </div>
                </div>
              </article>
            `;
          }).join("") : `
            <div class="card" style="grid-column:1 / -1;text-align:center;padding:28px">
              <p class="lead" style="margin:0 0 12px">No tienes publicaciones en la categoría <b>${escapeHtml(filter === "Foto" ? "Post / Foto" : filter)}</b>.</p>
              <button type="button" class="cta sm" data-cal-filter="Todas">Ver todas las ideas</button>
            </div>
          `}
        </section>
      ` : `
        <section>
          <div class="cal" style="margin-top:0">
            ${weekdays.map((d) => `<div class="dh">${d}</div>`).join("")}
            ${cells.join("")}
          </div>
        </section>
      `}

      ${showFullMonth ? `
        <section class="card">
          ${selectedPost ? (() => {
            const wf = getPostWorkflowStatus(selectedPost);
            const previewImg = selectedPost.customImage || imgMap[selectedPost.id] || getBeautyImageForPost(selectedPost, state.business);
            return `
              <div class="top">
                <div>
                  <span class="lbl">Publicación seleccionada</span>
                  <h2 style="margin-top:6px">${escapeHtml(selWeekday)} ${selectedDay} de ${escapeHtml(plan.monthLabel.split(" ")[0].toLowerCase())} · ${escapeHtml(selectedPost.scheduledTime || "19:00")}</h2>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap">
                  <button class="cta ghost sm" type="button" data-cal-ics="${escapeHtml(selectedPost.id)}">📆 Calendar</button>
                  <button class="cta ghost sm" type="button" data-cal-wa="${escapeHtml(selectedPost.id)}">📲 Recordar</button>
                  <button class="cta ghost" type="button" id="btn-cal-toggle-status">Estado: ${escapeHtml(wf.label)} ↻</button>
                  <button class="cta ghost" type="button" id="btn-cal-edit-post">Editar día</button>
                  <button class="cta" type="button" id="btn-cal-open-gen">Editar</button>
                </div>
              </div>
              <div class="cols" style="margin-top:16px;align-items:start">
                <div>
                  <div class="kv"><span>Publicación</span><span><b>${escapeHtml(selectedPost.title)}</b></span></div>
                  <div class="kv"><span>Plataforma y formato</span><span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon(selectedPost.network, 18)} ${escapeHtml(selectedPost.network)} · <span class="chip ${formatChipClass(selectedPost.format)}">${escapeHtml(selectedPost.format)}</span></span></div>
                  <div class="kv"><span>Hora programada</span><span><b>${escapeHtml(selectedPost.scheduledTime || "19:00")}</b></span></div>
                  <div class="kv"><span>Objetivo</span><span>${escapeHtml(selectedPost.objective)}</span></div>
                </div>
                <div class="bt-post-card" style="cursor:default">
                  <div class="bt-post-cover" style="height:125px">
                    <img src="${previewImg}" alt="${escapeHtml(selectedPost.title)}">
                    <span class="bt-net-badge">${renderSocialIcon(selectedPost.network, 14)} Vista previa</span>
                  </div>
                  <div class="bt-post-body">
                    <b>${escapeHtml(selectedPost.content?.titulo || selectedPost.title)}</b>
                  </div>
                </div>
              </div>
            `;
          })() : `
            <div class="top">
              <div>
                <span class="lbl">Día seleccionado</span>
                <h2 style="margin-top:6px">${escapeHtml(selWeekday)} ${selectedDay} de ${escapeHtml(plan.monthLabel.split(" ")[0].toLowerCase())}</h2>
              </div>
              <button class="cta" type="button" id="btn-cal-add-post">Programar publicación</button>
            </div>
          `}
        </section>
      ` : ""}
      `}
    `;
  }

  function getCtaChannelLabel(post, biz) {
    const ch = String(biz?.bookingChannel || "").trim();
    if (ch && ch.toLowerCase() !== "whatsapp") return ch;
    const net = String(post?.network || biz?.networks?.[0] || "").trim();
    if (net && !net.toLowerCase().includes("whatsapp")) return net;
    return ch || "WhatsApp";
  }

  function renderGenerador() {
    const plan = getActivePlan();
    const posts = plan.posts.slice().sort((a, b) => a.day - b.day);
    let post = (generatorPinnedInSession && posts.find((p) => p.id === state.ui.activePostId))
      || getUpcomingPostForPlan(plan);
    if (!post) {
      return `
        <div class="top"><div><p class="eyebrow">Generador de contenido</p><h1>Sin publicaciones</h1></div></div>
        <section class="card"><p class="lead">Primero genera un calendario editorial.</p><br><button class="cta" type="button" data-nav="calendario">Ir al calendario</button></section>
      `;
    }
    state.ui.activePostId = post.id;
    const c = post.content;
    const weekday = post.weekday || getWeekdayName(plan, post.day);
    const heading = `${weekday} ${post.day} de ${plan.monthLabel.split(" ")[0].toLowerCase()}`;

    const renderFieldCard = (fieldKey, label, value, allowCopy = true) => {
      if (state.ui.editingField === fieldKey) {
        return `
          <div class="card out">
            <span class="lbl">${label}</span>
            <textarea id="gen-edit-textarea">${escapeHtml(value)}</textarea>
            <div class="acts">
              <button class="cta sm" type="button" id="gen-save-field">Guardar</button>
              <button class="cta ghost sm" type="button" id="gen-cancel-field">Cancelar</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="card out">
          <span class="lbl">${label}</span>
          <p>${escapeHtml(value)}</p>
          <div class="acts">
            <button class="cta ghost sm" type="button" data-gen-edit="${fieldKey}">Editar</button>
            <button class="cta ghost sm" type="button" data-gen-regen="${fieldKey}">Regenerar</button>
            ${allowCopy ? `<button class="cta ghost sm" type="button" data-gen-copy="${fieldKey}">Copiar</button>` : ""}
          </div>
        </div>
      `;
    };

    const ctaChannel = getCtaChannelLabel(post, state.business);
    const guionHtml = state.ui.editingField === "guion"
      ? `
        <div class="card out sp">
          <span class="lbl">Guion del ${escapeHtml(post.format.toLowerCase())}</span>
          <textarea id="gen-edit-textarea" style="min-height:110px">${escapeHtml((c.guion || []).join("\n"))}</textarea>
          <div class="acts">
            <button class="cta sm" type="button" id="gen-save-field">Guardar</button>
            <button class="cta ghost sm" type="button" id="gen-cancel-field">Cancelar</button>
          </div>
        </div>
      `
      : `
        <div class="card out sp">
          <span class="lbl">Guion estructurado (0–20 seg)</span>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${(c.guion || []).map((sc, idx) => {
              const slot = idx === 0 ? "0–3 seg · Gancho visual" : idx === 1 ? "3–15 seg · Plano detalle" : `15–20 seg · CTA ${ctaChannel}`;
              return `<div class="script-step"><span class="script-time">${escapeHtml(slot)}</span><span>${escapeHtml(sc)}</span></div>`;
            }).join("")}
          </div>
          <div class="acts">
            <button class="cta ghost sm" type="button" data-gen-edit="guion">Editar</button>
            <button class="cta ghost sm" type="button" data-gen-regen="guion">Regenerar</button>
            <button class="cta ghost sm" type="button" data-gen-copy="guion">Copiar</button>
          </div>
        </div>
      `;

    const currentTone = post.tone || (state.business.tones && state.business.tones[0]) || "Cercano";
    const scheduleAdvice = getRecommendedPostingWindow(post);
    const recCardHtml = `
      <div class="card out">
        <span class="lbl">Recomendación · Formato y horario sugerido</span>
        <p>${escapeHtml(scheduleAdvice)}</p>
        <div class="acts">
          <span class="chip reel">${escapeHtml(post.network)} · ${escapeHtml(post.format)}</span>
        </div>
      </div>
    `;

    const advOpen = !!state.ui.copilotAdvancedOpen;
    const imgMap = getPlanPostImageMap(plan, state.business);
    const postImg = post.customImage || imgMap[post.id] || getBeautyImageForPost(post, state.business);
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Crear publicación · Listo para publicar</p>
          <h1>${escapeHtml(heading)}</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <select id="gen-post-select" style="width:auto;max-width:100%;height:44px">
            ${posts.map((p) => `<option value="${p.id}" ${p.id === post.id ? "selected" : ""}>${p.day} ${escapeHtml(plan.shortMonth)} · ${escapeHtml(p.title)}</option>`).join("")}
          </select>
          <button class="cta ghost sm" type="button" id="btn-gen-ics">📆 Mes en Calendar</button>
          <button class="cta ghost sm" type="button" id="btn-cop-toggle-adv">${advOpen ? "Ocultar ajustes" : "⚙️ Ajustes avanzados"}</button>
          <button class="cta ghost sm" type="button" id="btn-gen-regen-all">↻ Regenerar</button>
          <button class="cta sm" type="button" id="btn-gen-save-cal">Guardar en calendario</button>
        </div>
      </div>

      ${advOpen ? `
        <section class="bt-copilot-config">
          <label style="font-size:12.5px">Tema del contenido
            <input type="text" id="cop-topic" value="${escapeHtml(post.title)}" style="height:42px;margin-top:4px">
          </label>
          <label style="font-size:12.5px">Objetivo
            <select id="cop-obj" style="height:42px;margin-top:4px">
              ${["Mostrar resultados reales", "Educar y posicionar", "Generar confianza", "Reservar citas por WhatsApp"].map((o) => `<option value="${escapeHtml(o)}" ${post.objective === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("")}
            </select>
          </label>
          <label style="font-size:12.5px">Plataforma
            <select id="cop-net" style="height:42px;margin-top:4px">
              ${["Instagram", "TikTok", "Facebook"].map((n) => `<option value="${n}" ${post.network === n ? "selected" : ""}>${n}</option>`).join("")}
            </select>
          </label>
          <label style="font-size:12.5px">Formato y tono
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px">
              <select id="cop-fmt" style="height:42px">
                ${["Reel", "Carrusel", "Historia", "Foto"].map((f) => `<option value="${f}" ${post.format === f ? "selected" : ""}>${f}</option>`).join("")}
              </select>
              <select id="cop-tone" style="height:42px">
                ${BRAND_TONES.map((t) => `<option value="${escapeHtml(t)}" ${currentTone === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
              </select>
            </div>
          </label>
          <button type="button" class="cta sm bt-btn-plum" id="btn-cop-apply" style="height:42px !important">✨ Aplicar y generar</button>
        </section>
      ` : ""}

      <div style="display:none">
        <button type="button" id="btn-gen-preview"></button>
        <button type="button" id="btn-gen-cycle-format">${escapeHtml(post.format)}</button>
        <button type="button" id="btn-gen-cycle-net">${escapeHtml(post.network)}</button>
      </div>

      ${(() => {
        const uGen = ensureUsageState();
        const limGen = getActivePlanLimits();
        if (state.session?.role === "admin") return "";
        if ((uGen.tokens || 0) >= (limGen.tokens || 12000)) {
          return `
            <div class="adm-alert-banner warn" style="justify-content:space-between;flex-wrap:wrap">
              <span><b>⚡ Alcanzaste el límite de tokens IA de tu plan (${escapeHtml(displayPlanName(state.subscription))}):</b> actualiza tu plan para seguir generando ideas, copys y guiones.</span>
              <button type="button" class="cta sm" data-nav="planes">Mejorar plan ahora →</button>
            </div>
          `;
        }
        return "";
      })()}

      ${state.adminData?.aiControl?.killSwitch ? `
        <div class="adm-alert-banner warn">
          <span><b>🛡️ IA en pausa de seguridad:</b> La administración detuvo temporalmente las generaciones automáticas para controlar el consumo de API. Puedes editar todos los bloques manualmente.</span>
        </div>
      ` : ""}

      <section class="cols" style="align-items:start">
        <section class="lgrid">
          ${guionHtml}
          ${renderFieldCard("titulo", "Gancho (0–3 s)", c.titulo)}
          ${renderFieldCard("copy", "Copy + publicación", c.copy)}
          ${renderFieldCard("cta", `CTA (${escapeHtml(ctaChannel)})`, c.cta)}
          ${renderFieldCard("hashtags", "Hashtags", c.hashtags)}
          ${recCardHtml}
        </section>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <div class="row" style="margin-bottom:12px;gap:8px;flex-wrap:wrap">
              <h3 style="margin:0">Vista previa móvil</h3>
              <div class="acts">
                <label class="small-link" style="cursor:pointer;margin:0">
                  📤 Subir imagen
                  <input type="file" id="gen-upload-photo-input" accept="image/*" style="display:none">
                </label>
                <button type="button" class="small-link" id="btn-gen-pick-photo">🖼️ Del almacén</button>
              </div>
            </div>
            <div class="phone">
              <div class="ph-h">
                <span style="display:inline-flex;align-items:center;gap:8px">
                  <span class="biz-logo" style="width:26px;height:26px;font-size:10px">${renderLogoContent(state.business.name)}</span>
                  <span>${escapeHtml(state.business.socialLinks?.instagram || ("@" + (state.business.name || "tunegocio").toLowerCase().replace(/\s+/g, "")))}</span>
                </span>
                <span class="chip ${formatChipClass(post.format)}">${escapeHtml(post.format)}</span>
              </div>
              <div class="ph-img has-photo">
                <img src="${escapeHtml(postImg)}" alt="${escapeHtml(c.titulo)}">
                <div class="ph-img-overlay">
                  <b>${escapeHtml(c.titulo)}</b>
                  <span>${escapeHtml(c.idea)}</span>
                </div>
              </div>
              <div class="ph-b">
                <div><b>${escapeHtml((state.business.name || "tunegocio").toLowerCase().replace(/\s+/g, ""))}</b> ${escapeHtml(c.copy)}</div>
                <div><b>${escapeHtml(c.cta)}</b></div>
                <i>${escapeHtml(c.hashtags)}</i>
              </div>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <h3 style="margin:0;font-size:17px">Programación y publicación automática</h3>
              <span class="chip ${state.subscription === "Premium" || state.session?.role === "admin" ? "ok" : "car"}">${state.subscription === "Premium" ? "Premium" : state.session?.role === "admin" ? "Admin" : "Plan " + escapeHtml(displayPlanName(state.subscription))}</span>
            </div>
            <p class="hint" style="margin:0">Define día, hora óptima, sube tu imagen real y programa o publica directo en Instagram Profesional.</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label style="font-size:12.5px">Red social
                <select id="gen-sched-net" style="height:38px;margin-top:4px">
                  ${["Instagram", "TikTok", "Facebook"].map((n) => `<option value="${n}" ${post.network === n ? "selected" : ""}>${n}</option>`).join("")}
                </select>
              </label>
              <label style="font-size:12.5px">Hora programada
                <input type="time" id="gen-sched-time" value="${escapeHtml(post.scheduledTime || "19:00")}" style="height:38px;margin-top:4px">
              </label>
            </div>
            <div class="acts" style="flex-wrap:wrap">
              <button type="button" class="cta sm" id="btn-gen-sched-save">📅 Guardar programación (${post.day} ${escapeHtml(plan.shortMonth)})</button>
              <button type="button" class="cta ghost sm" id="btn-gen-open-heatmap">⏰ Mejores horarios</button>
            </div>
            <div id="gen-ig-box" class="gen-ig-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <b style="font-size:13px">📸 Publicación directa en Instagram</b>
                ${(state.subscription === "Premium" || state.session?.role === "admin") ? `
                  <span class="chip ${post.publicImageUrl || (post.customImage && !String(post.customImage).startsWith("data:")) ? "ok" : "car"}" style="font-size:11px">${post.publicImageUrl ? "Imagen en servidor ✓" : "Imagen lista para subir"}</span>
                ` : `
                  <span class="chip car" style="font-size:11px">Exclusivo Premium</span>
                `}
              </div>
              ${(state.subscription === "Premium" || state.session?.role === "admin") ? `
                <div id="gen-ig-status-line" class="hint" style="font-size:12.5px">Verificando conexión con Instagram...</div>
                ${state.ui?.igNotice?.status === "error" ? `
                  <div style="font-size:12px;color:#b42318;background:#FEF3F2;border:1px solid #FECDCA;border-radius:10px;padding:8px 10px">
                    <b>No se pudo vincular Instagram:</b> ${escapeHtml(state.ui.igNotice.reason || "Meta rechazó el acceso en modo revisión. Asegúrate de tener cuenta Profesional vinculada a Facebook o estar autorizado como evaluador.")}
                  </div>
                ` : ""}
                <div class="acts" style="flex-wrap:wrap">
                  <button type="button" class="cta sm" id="btn-gen-ig-schedule">🚀 Programar en Instagram (${post.day} ${escapeHtml(plan.shortMonth)})</button>
                  <button type="button" class="cta ghost sm" id="btn-gen-ig-publish-now">⚡ Publicar ahora</button>
                </div>
                <div id="gen-ig-queue"></div>
              ` : `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                  <span class="hint" style="font-size:12.5px">La vinculación y auto-publicación en Instagram es exclusiva del <b>Plan Premium</b>.</span>
                  <button type="button" class="cta sm" data-nav="planes">✨ Pasar a Premium</button>
                </div>
              `}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  let assetsFilter = "Todas";

  function renderActivos() {
    const bank = state.assetsBank || [];
    const services = ["Todas", ...Array.from(new Set(bank.map((a) => a.service)))];
    const items = assetsFilter === "Todas" ? bank : bank.filter((a) => a.service === assetsFilter);
    const hashtags = localHashtagPack(state.business);
    const np = getNicheProfile(state.business.type, state.business);
    const serviceOpts = Array.from(new Set([
      ...(state.business.servicesCatalog || []).map((s) => s.name),
      ...(state.thematicLines || []).map((l) => l.title),
      ...np.lines.map((l) => l.title),
      "Resultados reales",
      "Proceso del servicio"
    ])).filter(Boolean);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Herramientas visuales · Fotos de tu negocio</p>
          <h1>Almacén visual</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <select id="act-new-service" style="width:auto;height:42px;max-width:230px">
            ${serviceOpts.map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join("")}
          </select>
          <input type="hidden" id="act-new-stage" value="Antes y Después">
          <label class="cta sm" style="cursor:pointer">
            + Subir foto
            <input type="file" id="act-upload-input" accept="image/*" style="display:none">
          </label>
        </div>
      </div>

      <div class="filters">
        ${services.map((srv) => `
          <button type="button" class="f ${assetsFilter === srv ? "on" : ""}" data-act-filter="${escapeHtml(srv)}">${escapeHtml(srv)}</button>
        `).join("")}
      </div>

      <section class="bt-gallery-grid">
        ${items.map((a) => `
          <article class="bt-gallery-card">
            <div class="bt-gallery-img">
              <img src="${escapeHtml(a.img)}" alt="${escapeHtml(a.title)}">
              <span class="inspo-tag">${escapeHtml(a.stage)} · ${escapeHtml(a.service)}</span>
            </div>
            <div class="bt-gallery-body">
              <div>
                <b style="font-size:15px">${escapeHtml(a.title)}</b>
              </div>
              <div class="acts">
                <button type="button" class="cta ghost sm" data-act-schedule="${escapeHtml(a.id)}">Usar</button>
                <button type="button" class="small-link" data-act-del="${escapeHtml(a.id)}" title="Quitar">×</button>
              </div>
            </div>
          </article>
        `).join("")}
      </section>

      <section class="card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
        <div style="flex:1;min-width:240px">
          <h3 style="margin:0 0 6px;font-size:18px">Hashtags locales listos para copiar</h3>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <input type="text" id="act-city" value="${escapeHtml(state.business.location || "Guayaquil")}" placeholder="Tu ciudad" style="width:180px;height:38px">
            <span class="hint" id="act-hashtags-box">${escapeHtml(hashtags)}</span>
          </div>
        </div>
        <button type="button" class="cta sm" id="btn-act-copy-tags">Copiar hashtags</button>
      </section>
    `;
  }

  function renderBio() {
    const pub = (publicBioSlug && publicBioLoadedData) ? publicBioLoadedData : null;
    const b = pub ? pub : state.business;
    const bank = (pub ? pub.assetsBank : state.assetsBank || []).slice(0, 2);
    const catalog = (b.servicesCatalog && b.servicesCatalog.length)
      ? b.servicesCatalog
      : [
          { name: "Servicio estrella", price: "$25" },
          { name: "Paquete completo", price: "$45" }
        ];
    const typeLabel = pub ? (pub.type || "") : getActiveBusinessTypeLabel(b);
    return `
      ${renderThemeButton("theme-float")}
      <div class="bio-shell">
        <div class="bio-card">
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px">
            <div class="av" style="width:74px;height:74px;font-size:26px">${b.logoDataUrl ? `<img src="${escapeHtml(b.logoDataUrl)}" alt="${escapeHtml(b.name)}">` : escapeHtml(getInitials(b.name))}</div>
            <div>
              <h2 style="margin:0;font-size:24px">${escapeHtml(b.name || "Mi Estudio")}</h2>
              <p class="hint" style="margin:4px 0 0">${escapeHtml(typeLabel)}${b.location ? ` · ${escapeHtml(b.location)}` : ""}</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              ${renderSocialIcons(b.networks || ["Instagram", "TikTok", "WhatsApp Business"], 22)}
            </div>
          </div>

          <button type="button" class="cta" id="btn-bio-book" style="width:100%">
            ${renderSocialIcon("WhatsApp Business", 20)} Agendar cita por WhatsApp
          </button>

          <div>
            <span class="lbl">Servicios y precios</span>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
              ${catalog.map((s) => `
                <div class="bio-svc">
                  <span>${escapeHtml(s.name)}</span>
                  <b style="color:#6F4CE0">${escapeHtml(s.price)}</b>
                </div>
              `).join("")}
            </div>
          </div>

          ${bank.length ? `
            <div>
              <span class="lbl">Resultados reales</span>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">
                ${bank.map((item) => `
                  <div class="inspo-card" style="box-shadow:none">
                    <div class="inspo-img" style="height:105px"><img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.title)}"></div>
                    <div class="inspo-body" style="padding:8px 10px"><b style="font-size:12px">${escapeHtml(item.title)}</b></div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}

          <div class="row" style="padding-top:8px;border-top:1px solid #EAE4FA">
            <span class="hint">Creado con <b>PlanConect</b></span>
            ${state.session.loggedIn ? `<a href="#herramientas" data-nav="herramientas">Volver al panel</a>` : `<a href="#bienvenida" data-nav="bienvenida">Conocer PlanConect</a>`}
          </div>
        </div>
      </div>
    `;
  }

  function renderBioTool() {
    const b = state.business || {};
    const bioUrl = getBioShareUrl(b);
    const bioHash = `bio/${slugifyBusiness(b.name || "mi-negocio")}`;
    const isCompleted = !!b.profileCompleted && !!b.name;
    const rawWa = (b.socialLinks?.whatsapp || "").replace(/\D/g, "");
    const catalog = b.servicesCatalog || [];

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Herramienta de conversión · Instagram, TikTok y QR en local</p>
          <h1>Mi Link-in-Bio</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" class="cta ghost sm" id="btn-tool-copy-bio">Copiar enlace público</button>
          <button type="button" class="cta sm" id="btn-tool-open-bio" data-open-bio-hash="${escapeHtml(bioHash)}">Abrir vista pública ↗</button>
        </div>
      </div>

      <section class="bio-tool-grid">
        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Tu enlace público para Instagram y TikTok</h3>
            <p class="hint" style="margin:0">Cualquier persona que haga clic verá tus servicios, precios y botón directo a WhatsApp sin iniciar sesión:</p>
            <code style="word-break:break-all">${escapeHtml(bioUrl)}</code>
            <div class="acts">
              <button type="button" class="cta ghost sm" id="btn-tool-copy-bio-2">Copiar enlace</button>
              <button type="button" class="cta sm" id="btn-tool-open-bio-2" data-open-bio-hash="${escapeHtml(bioHash)}">Ver como cliente</button>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div class="row">
              <h3 style="margin:0">Servicios y precios en tu Link-in-Bio</h3>
              <span class="chip car">${catalog.length} servicios</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${catalog.length ? catalog.map((s, idx) => `
                <div class="bio-svc" style="gap:10px">
                  <span style="flex:1">${escapeHtml(s.name)}</span>
                  <b style="color:#6F4CE0">${escapeHtml(s.price)}</b>
                  <button type="button" class="small-link" data-bio-del-svc="${idx}" title="Quitar">✕</button>
                </div>
              `).join("") : `<p class="hint" style="margin:0">Aún no agregas servicios con precio. Añade el primero abajo.</p>`}
            </div>
            <div class="bio-svc-edit-row" style="margin-top:4px">
              <input type="text" id="bio-svc-name" placeholder="Servicio (ej. Corte fade, Balayage...)" style="height:40px">
              <input type="text" id="bio-svc-price" placeholder="Precio ($15)" style="height:40px">
              <button type="button" class="cta sm" id="btn-bio-add-svc">+ Agregar</button>
            </div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="bio-qr-box">
            <b style="font-size:15px">Código QR para tu mostrador o espejo</b>
            <p class="hint" style="margin:0;font-size:12.5px">Tus clientes escanean el QR con su cámara y abren tu catálogo + WhatsApp al instante.</p>
            <div class="bio-qr-svg" id="bio-qr-preview">${renderQrSvg(bioUrl, 168)}</div>
            <div class="acts">
              <button type="button" class="cta sm" id="btn-download-qr">⬇ Descargar QR (PNG)</button>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:10px">
            <h3 style="margin:0">Resumen de conexión</h3>
            <div class="kv"><span>Nombre público</span><span><b>${escapeHtml(b.name || "Aún sin configurar")}</b></span></div>
            <div class="kv"><span>WhatsApp</span><span>${escapeHtml(rawWa ? `+${rawWa}` : "Pendiente en Mi perfil")}</span></div>
            <div class="kv"><span>Clics acumulados</span><span><b>${Number(state.funnel?.linkClicks || 0)}</b> · <span>${Number(state.funnel?.whatsappBookings || 0)} citas</span></span></div>
            ${!isCompleted ? `<button type="button" class="cta ghost sm" data-nav="mi-negocio">Completar perfil →</button>` : ""}
          </div>
        </div>
      </section>
    `;
  }

  function renderSeguimiento() {
    const plan = getActivePlan();
    const posts = (plan.posts || []).slice().sort((a, b) => a.day - b.day);
    const totalViews = posts.reduce((acc, p) => acc + (Number(p.metrics?.views || p.metrics?.reach) || 0), 0);
    const funnel = state.funnel || { linkClicks: 0, whatsappBookings: 0 };
    const linkClicks = Number(funnel.linkClicks || 0);
    const bookingsGot = Number(funnel.whatsappBookings ?? state.business.bookingCount ?? 0);
    const bioUrl = `${window.location.origin}${window.location.pathname}#bio`;

    const chartPosts = posts.length
      ? posts.slice(0, 6).map((p) => ({
          label: `${p.day} ${plan.shortMonth}`,
          views: Number(p.metrics?.views || p.metrics?.reach) || 0
        }))
      : [{ label: "Sin posts", views: 0 }];
    const maxViews = Math.max(10, ...chartPosts.map((c) => c.views));
    const maxFunnel = Math.max(10, totalViews, linkClicks, bookingsGot);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Resultados reales de tu contenido</p>
          <h1>Seguimiento de resultados</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" data-nav="calendario">Ir al calendario</button>
        </div>
      </div>

      <section class="bt-simple-metrics">
        <div class="bt-metric-big">
          <span class="bt-kpi-ico lv" style="width:56px;height:56px;font-size:24px">👀</span>
          <div>
            <span class="lbl" style="font-size:12px">Vistas totales este mes</span>
            <div class="bt-metric-big-val">${totalViews.toLocaleString("es-EC")}</div>
            <span class="hint">Personas que vieron tus publicaciones</span>
          </div>
        </div>
        <div class="bt-metric-big rose">
          <span class="bt-kpi-ico pk" style="width:56px;height:56px;font-size:24px">🗓️</span>
          <div>
            <span class="lbl" style="font-size:12px">Citas conseguidas</span>
            <div class="bt-metric-big-val">${bookingsGot}</div>
            <span class="hint">Reservas iniciadas desde tus publicaciones y WhatsApp</span>
          </div>
        </div>
      </section>

      <section class="bt-vchart-wrap">
        <div class="card">
          <div class="row" style="margin-bottom:8px">
            <h3 style="margin:0">Vistas por publicación</h3>
            <span class="chip car">Últimas ${chartPosts.length} piezas</span>
          </div>
          <div class="bt-vchart-bars">
            ${chartPosts.map((item, idx) => {
              const pct = Math.max(18, Math.round((item.views / maxViews) * 100));
              return `
                <div class="bt-vchart-col">
                  <span class="bt-vchart-val">${item.views}</span>
                  <div class="bt-vchart-bar ${idx % 2 === 1 ? "rose" : ""}" style="height:${pct}%"></div>
                  <span class="bt-vchart-lbl">${escapeHtml(item.label)}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="card">
          <div class="row" style="margin-bottom:8px">
            <h3 style="margin:0">Embudo a citas</h3>
            <span class="chip reel">Conversión</span>
          </div>
          <div class="bt-vchart-bars">
            <div class="bt-vchart-col">
              <span class="bt-vchart-val">${totalViews.toLocaleString("es-EC")}</span>
              <div class="bt-vchart-bar" style="height:${totalViews > 0 ? Math.max(20, Math.round((totalViews / maxFunnel) * 100)) : 8}%"></div>
              <span class="bt-vchart-lbl">Vistas</span>
            </div>
            <div class="bt-vchart-col">
              <span class="bt-vchart-val">${linkClicks}</span>
              <div class="bt-vchart-bar rose" style="height:${linkClicks > 0 ? Math.max(18, Math.round((linkClicks / maxFunnel) * 100)) : 8}%"></div>
              <span class="bt-vchart-lbl">Clics WhatsApp</span>
            </div>
            <div class="bt-vchart-col">
              <span class="bt-vchart-val">${bookingsGot}</span>
              <div class="bt-vchart-bar" style="height:${bookingsGot > 0 ? Math.max(16, Math.round((bookingsGot / maxFunnel) * 100)) : 8}%"></div>
              <span class="bt-vchart-lbl">Citas</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card" style="display:flex;justify-content:space-between;align-items:end;gap:14px;flex-wrap:wrap">
        <label style="flex:1;min-width:180px">Actualizar vistas totales
          <input type="number" id="seg-views-total" value="${totalViews}" min="0" style="margin-top:6px">
        </label>
        <label style="flex:1;min-width:180px">Actualizar citas conseguidas
          <input type="number" id="seg-bookings-total" value="${bookingsGot}" min="0" style="margin-top:6px">
        </label>
        <div class="acts">
          <button class="cta sm" type="button" id="btn-seg-save">Guardar</button>
          <button class="cta ghost sm" type="button" id="btn-seg-save-top" style="display:none"></button>
          <button class="cta ghost sm" type="button" id="btn-seg-export" style="display:none"></button>
        </div>
      </section>

      ${(() => {
        const uVal = Number(state.ui.valUtility || 0);
        const eVal = Number(state.ui.valEase || 0);
        const rateLabels = ["", "1 de 5 · Necesita mejorar", "2 de 5 · Regular", "3 de 5 · Buena", "4 de 5 · Muy buena", "5 de 5 · ¡Excelente!"];
        const heartHandSvg = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66"/><path d="m18 15-2-2"/><path d="m15 18-2-2"/></svg>`;
        const headsetSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>`;
        const starSvg = `<svg width="26" height="26" viewBox="0 0 24 24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
        return `
          <section class="card val-card">
            <div class="val-head">
              <div class="val-head-ico" aria-hidden="true">${heartHandSvg}</div>
              <div>
                <h3 style="margin:0;font-size:17px">Tu experiencia nos importa</h3>
                <p class="hint" style="margin:2px 0 0">Ayúdanos a seguir creciendo contigo.</p>
              </div>
            </div>
            <div class="val-sep"></div>
            <div class="val-boxes">
              <div class="val-box">
                <b class="val-box-title">Utilidad de la plataforma</b>
                <div class="val-stars" data-val-group="utility">
                  ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="val-star-btn ${n <= uVal ? "on" : ""}" data-val-utility="${n}" aria-label="${n} estrellas de utilidad">${starSvg}</button>`).join("")}
                </div>
                <span class="val-box-hint">${uVal ? rateLabels[uVal] : "Selecciona tu valoración"}</span>
              </div>
              <div class="val-box">
                <b class="val-box-title">Facilidad de uso</b>
                <div class="val-stars" data-val-group="ease">
                  ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="val-star-btn ${n <= eVal ? "on" : ""}" data-val-ease="${n}" aria-label="${n} estrellas de facilidad">${starSvg}</button>`).join("")}
                </div>
                <span class="val-box-hint">${eVal ? rateLabels[eVal] : "Selecciona tu valoración"}</span>
              </div>
            </div>
            <label class="val-comment-lbl">¿Qué podemos mejorar? (Opcional)
              <textarea id="val-comment" placeholder="Nos encantaría conocer tus sugerencias..." style="min-height:80px;margin-top:8px"></textarea>
            </label>
            <div style="display:flex;justify-content:flex-end">
              <button type="button" class="cta sm" id="btn-val-submit">Enviar mi opinión</button>
            </div>
            <div class="val-sep"></div>
            <div class="val-foot">
              <div class="val-foot-left">
                <span class="val-foot-ico" aria-hidden="true">${headsetSvg}</span>
                <div>
                  <b style="display:block;font-size:14px">¿Necesitas ayuda?</b>
                  <span class="hint" style="font-size:13px">Estamos aquí para acompañarte.</span>
                </div>
              </div>
              <button type="button" class="small-link val-support-link" id="btn-val-contact-support">Contactar a soporte →</button>
            </div>
          </section>
        `;
      })()}
    `;
  }

  function renderHistorial() {
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Historial de planes</p>
          <h1>Tus planes anteriores</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta" type="button" id="btn-hist-new">Nuevo plan</button>
        </div>
      </div>
      <section class="card">
        <table class="tbl">
          <thead>
            <tr><th>Plan</th><th>Redes</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            ${state.plans.map((p) => `
              <tr>
                <td><b>${escapeHtml(p.name)}</b></td>
                <td>${renderSocialIcons(p.networks, 20)}</td>
                <td><span class="chip ${p.id === state.activePlanId || p.status === "Activo" ? "ok" : "pend"}">${escapeHtml(p.id === state.activePlanId ? "Activo" : p.status)}</span></td>
                <td>
                  <div class="acts">
                    <button class="cta ghost sm" type="button" data-plan-view="${p.id}">Ver</button>
                    <button class="cta ghost sm" type="button" data-plan-dup="${p.id}">Duplicar</button>
                    <button class="cta ghost sm" type="button" data-plan-pdf="${p.id}">PDF</button>
                    <button class="cta ghost sm" type="button" data-plan-excel="${p.id}">Excel</button>
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </section>
    `;
  }

  function renderPlanes() {
    enforceLocalSubscriptionExpiry();
    const cards = getPlansCatalog();
    const checkSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
    const hasChosen = !!state.subscription && state.subscription !== "Sin plan";
    const activeCard = hasChosen ? cards.find((c) => c.id === state.subscription) : null;
    const ppNoticeRaw = state.ui.payphoneNotice || null;
    const ppNotice = getPayphoneNoticeDisplay(ppNoticeRaw);
    const subStatus = getSubscriptionStatus();
    const activePrice = getPlanPrice(state.subscription);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Mi Plan</p>
          <h1>${hasChosen ? `Plan actual: ${escapeHtml(displayPlanName(state.subscription))}` : "Elige tu plan en PlanConect"}</h1>
        </div>
      </div>

      ${ppNotice ? `
        <div class="adm-alert-banner ${ppNotice.isError ? "warn" : ""}" style="margin-bottom:14px;gap:12px;flex-wrap:wrap">
          <span>${escapeHtml(ppNotice.text)}</span>
          <button type="button" class="cta ghost sm" id="btn-pp-dismiss-notice">Entendido</button>
        </div>
      ` : ""}

      ${subStatus.isPaid && subStatus.expiringSoon ? `
        <div class="adm-alert-banner warn" style="margin-bottom:14px;gap:12px;flex-wrap:wrap">
          <span>⏳ <b>${subStatus.daysLeft === 0 ? "¡Tu suscripción vence hoy!" : `Tu suscripción vence en ${subStatus.daysLeft} día${subStatus.daysLeft === 1 ? "" : "s"}`}</b> (${escapeHtml(subStatus.renewalDate)}). PayPhone cobra por pago único (sin débito automático cada mes): si pasa esa fecha sin renovar, volverás al plan Free.</span>
          <button type="button" class="cta sm" data-choose-plan="${escapeHtml(state.subscription)}">🔄 Renovar ${escapeHtml(displayPlanName(state.subscription))} ($${activePrice})</button>
        </div>
      ` : ""}

      <section class="bt-onboard-hero" style="padding:22px 26px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;width:100%">
          <div>
            <span class="chip ${hasChosen ? "reel" : "his"}">${hasChosen ? "Suscripción activa" : "Sin plan seleccionado"}</span>
            <h3 style="margin:8px 0 4px">${hasChosen ? `Tienes activo el plan ${escapeHtml(displayPlanName(state.subscription))} (${activeCard ? activeCard.price + " " + activeCard.period : ""})` : "Todavía no has elegido un plan"}</h3>
            <p class="hint" style="margin:0">${(() => {
              if (subStatus.isPaid && subStatus.renewalDate !== "—") {
                const daysTxt = subStatus.daysLeft !== null && subStatus.daysLeft !== undefined
                  ? (subStatus.daysLeft === 0 ? " (vence hoy)" : ` (faltan ${subStatus.daysLeft} día${subStatus.daysLeft === 1 ? "" : "s"})`)
                  : "";
                return `Vencimiento actual: <b>${escapeHtml(subStatus.renewalDate)}</b>${daysTxt}. PayPhone cobra por pago único (sin débito automático mensual); puedes renovar o cambiar cuando quieras.`;
              }
              return hasChosen ? "Puedes cambiar o mejorar tu plan en cualquier momento desde las opciones de abajo." : "Como usuario nuevo aún no tienes ningún plan asignado. Selecciona abajo el plan que mejor se adapte a tu negocio.";
            })()}</p>
          </div>
          ${hasChosen && activeCard ? `<span class="chip car">${escapeHtml(activeCard.badge)}</span>` : ""}
        </div>
      </section>

      ${(() => {
        const u = ensureUsageState();
        const lim = getActivePlanLimits();
        return `
          <section class="card" style="display:flex;flex-direction:column;gap:12px">
            <div class="row">
              <h3 style="margin:0">Tu consumo este mes</h3>
              <span class="hint">Límites incluidos en ${hasChosen ? escapeHtml(displayPlanName(state.subscription)) : "Free"}</span>
            </div>
            <div class="plan-usage-grid">
              <div class="plan-usage-item">
                <div class="row"><b style="font-size:13.5px">Tokens IA / mes</b><span><b>${(u.tokens || 0).toLocaleString("es-EC")}</b> / ${(lim.tokens || 12000).toLocaleString("es-EC")}</span></div>
                <div class="pb"><i style="width:${Math.min(100, Math.round(((u.tokens || 0) / (lim.tokens || 12000)) * 100))}%"></i></div>
              </div>
              <div class="plan-usage-item">
                <div class="row"><b style="font-size:13.5px">Ideas</b><span><b>${u.ideas}</b> / ${lim.ideas}</span></div>
                <div class="pb"><i style="width:${Math.min(100, Math.round((u.ideas / lim.ideas) * 100))}%"></i></div>
              </div>
              <div class="plan-usage-item">
                <div class="row"><b style="font-size:13.5px">Copys y hashtags</b><span><b>${u.copys}</b> / ${lim.copys}</span></div>
                <div class="pb"><i style="width:${Math.min(100, Math.round((u.copys / lim.copys) * 100))}%"></i></div>
              </div>
              <div class="plan-usage-item">
                <div class="row"><b style="font-size:13.5px">Guiones 0–20 s</b><span><b>${u.scripts}</b> / ${lim.scripts}</span></div>
                <div class="pb"><i style="width:${Math.min(100, Math.round((u.scripts / lim.scripts) * 100))}%"></i></div>
              </div>
            </div>
          </section>
        `;
      })()}

      <section class="grid4">
        ${cards.map((c) => {
          const isCurrent = state.subscription === c.id;
          return `
            <div class="plan-card-saas ${c.rec || isCurrent ? "rec" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <div class="plan-ico" style="background:${c.pillBg === "#6F4CE0" ? "#DCD2FA" : c.pillBg}">${c.icon}</div>
                <span class="chip" style="background:${isCurrent ? "#6F4CE0" : c.pillBg};color:${isCurrent ? "#FFFFFF" : c.pillColor}">${isCurrent ? "Plan actual" : escapeHtml(c.badge)}</span>
              </div>
              <div>
                <h3 style="margin:4px 0 2px">${escapeHtml(c.title)}</h3>
                <p class="hint" style="margin:0">${escapeHtml(c.sub)}</p>
              </div>
              <div style="display:flex;align-items:baseline;gap:6px">
                <span class="pr">${escapeHtml(c.price)}</span>
                <span class="hint">${escapeHtml(c.period)}</span>
              </div>
              <div>
                ${c.features.map((f) => `<div class="plan-check">${checkSvg}<span>${escapeHtml(f)}</span></div>`).join("")}
              </div>
              <button class="cta sm ${c.rec || isCurrent ? "" : "ghost"}" style="margin-top:auto" type="button" data-choose-plan="${escapeHtml(c.id)}">
                ${isCurrent ? (c.id === "Gratis" ? "Plan activo" : "🔄 Renovar (+30 días)") : escapeHtml(c.btnText)}
              </button>
            </div>
          `;
        }).join("")}
      </section>
    `;
  }

  function renderAdmin() {
    if (state.session.role !== "admin") {
      return `
        <div class="top">
          <div>
            <p class="eyebrow">Acceso restringido</p>
            <h1>Panel exclusivo de administración</h1>
          </div>
        </div>
        <section class="card">
          <p class="lead">Esta sección solo está disponible para la administración de PlanConect.</p>
          <div style="margin-top:16px">
            <button class="cta" type="button" data-nav="panel">Volver a Inicio</button>
          </div>
        </section>
      `;
    }

    const adm = state.adminData;
    const accounts = adm.accounts || [];
    const activeAccounts = accounts.filter((a) => a.status === "Activo" || a.status === "En Prueba");
    const inactiveAccounts = accounts.filter((a) => ["Inactivo", "Suspendido", "Cancelado", "Pendiente de pago"].includes(a.status));
    const freeAccounts = accounts.filter((a) => !a.plan || a.plan === "Gratis" || a.plan === "Sin plan" || getPlanPrice(a.plan) === 0);
    const paidAccounts = accounts.filter((a) => getPlanPrice(a.plan) > 0 && !["Inactivo", "Suspendido", "Cancelado"].includes(a.status));
    const getAccTokens = (a) => Number(a?.tokensUsed || 0);
    const getAccScripts = (a) => Number(a?.scriptsCount || 0);
    const totalTokens = accounts.reduce((s, a) => s + getAccTokens(a), 0);
    const totalScripts = accounts.reduce((s, a) => s + getAccScripts(a), 0);

    let tab = state.ui.adminTab || "general";
    if (tab === "pagos" || tab === "financiero") tab = "planes";
    if (tab === "negocios" || tab === "cambios") tab = "usuarios";
    if (tab === "config") tab = "seguridad";

    const userStatusFilter = state.ui.adminUserStatusFilter || "Todos";
    const ticketFilter = state.ui.adminTicketFilter || "Todos";
    const ticketCatFilter = state.ui.adminTicketCatFilter || "Todas";
    const regPeriod = state.ui.adminRegPeriod || "mensual";
    const query = (state.ui.adminSearch || "").trim().toLowerCase();

    const filteredAccounts = accounts.filter((a) => {
      const okSt = userStatusFilter === "Todos" || a.status === userStatusFilter;
      const okQ = !query
        || (a.businessName || "").toLowerCase().includes(query)
        || (a.owner || "").toLowerCase().includes(query)
        || (a.email || "").toLowerCase().includes(query)
        || (a.type || "").toLowerCase().includes(query);
      return okSt && okQ;
    });

    const filteredPayments = (adm.payments || []).filter((p) => {
      if (p.method === "PayPhone En Línea" && p.status !== "Pagado") return false;
      const okQ = !query || (p.businessName || "").toLowerCase().includes(query) || (p.id || "").toLowerCase().includes(query);
      return okQ;
    });

    const nicheCounts = {};
    accounts.forEach((a) => {
      const key = a.type || "Belleza";
      nicheCounts[key] = (nicheCounts[key] || 0) + 1;
    });
    const nicheEntries = Object.entries(nicheCounts).sort((a, b) => b[1] - a[1]);

    const adminHeaderMap = {
      general: { eyebrow: "PLANConect | ADMIN · Supervisión general", title: "Resumen general de la plataforma" },
      usuarios: { eyebrow: "PLANConect | ADMIN · Cuentas y negocios", title: "Gestión de usuarios" },
      planes: { eyebrow: "PLANConect | ADMIN · Monetización y límites", title: "Gestión de planes y suscripciones" },
      contenido: { eyebrow: "PLANConect | ADMIN · Especialidades y recursos", title: "Gestión de contenido y categorías" },
      ia: { eyebrow: "PLANConect | ADMIN · Supervisión de asistente", title: "Control de inteligencia artificial" },
      soporte: { eyebrow: "PLANConect | ADMIN · Atención y feedback", title: "Soporte y solicitudes" },
      seguridad: { eyebrow: "PLANConect | ADMIN · Sistema y privacidad", title: "Seguridad y privacidad" }
    };
    const admHead = adminHeaderMap[tab] || adminHeaderMap.general;

    let tabHtml = "";
    if (tab === "general") {
      const openTicketsCount = (adm.supportTickets || []).filter((t) => t.status !== "Resuelto").length;
      const valRows = adm.validationFeedback || [];
      const regSeries = (adm.registrationsByPeriod && Array.isArray(adm.registrationsByPeriod[regPeriod]) && adm.registrationsByPeriod[regPeriod].length)
        ? adm.registrationsByPeriod[regPeriod]
        : [
            { label: "Sem 1", count: 0 }, { label: "Sem 2", count: 0 }, { label: "Sem 3", count: 0 }, { label: "Sem 4", count: accounts.length }
          ];
      const maxReg = Math.max(1, ...regSeries.map((r) => Number(r.count || 0)));
      const planDist = ["Gratis", "Básico", "Pro", "Premium"].map((pl) => ({
        id: pl,
        label: displayPlanName(pl),
        count: accounts.filter((a) => a.plan === pl).length
      }));
      const totalDbPlans = adm.platformStats?.totalPlans ?? 0;
      const totalDbPosts = adm.platformStats?.totalPosts ?? 0;

      tabHtml = `
        <section class="kpi-grid">
          <div class="kpi-card">
            <span class="lbl">Usuarios registrados</span>
            <span class="kpi-val">${accounts.length}</span>
            <span class="hint">${activeAccounts.length} activos · ${inactiveAccounts.length} inactivos/susp.</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Emprendimientos registrados</span>
            <span class="kpi-val">${accounts.length}</span>
            <span class="hint">${nicheEntries.length} especialidades de belleza y servicios</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Suscripciones activas</span>
            <span class="kpi-val">${paidAccounts.length} de pago</span>
            <span class="hint">${freeAccounts.length} en plan Free · ${paidAccounts.length} suscripciones pagadas</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Actividad de la plataforma</span>
            <span class="kpi-val">${totalScripts}</span>
            <span class="hint">guiones IA · ${totalDbPosts} publicaciones · ${openTicketsCount} tickets abiertos</span>
          </div>
        </section>

        <section class="cols">
          <div class="card adm-chart-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Nuevos registros por período</h3>
                <p class="hint" style="margin:4px 0 0">Altas recientes de emprendedoras en PlanConect</p>
              </div>
              <div class="filters">
                ${[
                  { id: "semanal", label: "7 días" },
                  { id: "mensual", label: "Este mes" },
                  { id: "trimestral", label: "Trimestre" }
                ].map((p) => `<button type="button" class="f ${regPeriod === p.id ? "on" : ""}" data-adm-regperiod="${p.id}">${p.label}</button>`).join("")}
              </div>
            </div>
            <div class="churn-chart">
              ${regSeries.map((pt) => {
                const h = Math.min(130, Math.max(20, Math.round((Number(pt.count) / maxReg) * 120)));
                return `
                  <div class="churn-col">
                    <span class="churn-val">+${pt.count}</span>
                    <div class="churn-bar ok" style="height:${h}px;background:linear-gradient(180deg,#8A68EE,#6F4CE0)"></div>
                    <span class="churn-lbl">${escapeHtml(pt.label)}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
              <h3 style="margin:0">Distribución por plan</h3>
              <button type="button" class="small-link" data-adm-nav="planes">Administrar planes →</button>
            </div>
            <div class="niche-list">
              ${planDist.map((pl) => {
                const pct = Math.round((pl.count / Math.max(1, accounts.length)) * 100);
                return `
                  <div class="niche-row">
                    <b>${escapeHtml(pl.label)}</b>
                    <div class="niche-track"><div class="niche-fill" style="width:${pct}%"></div></div>
                    <span style="text-align:right"><b>${pl.count}</b> (${pct}%)</span>
                  </div>
                `;
              }).join("")}
            </div>
            <div class="kv"><span>Planes estratégicos creados</span><span><b>${totalDbPlans}</b></span></div>
            <div class="kv"><span>Encuestas de validación recibidas</span><span><b>${valRows.length}</b></span></div>
          </div>
        </section>

        <section class="cols">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
              <h3 style="margin:0">Emprendimientos por especialidad</h3>
              <button type="button" class="small-link" data-adm-nav="contenido">Gestionar categorías →</button>
            </div>
            <div class="niche-list">
              ${nicheEntries.length ? nicheEntries.map(([niche, cnt]) => {
                const pct = Math.round((cnt / Math.max(1, accounts.length)) * 100);
                return `
                  <div class="niche-row">
                    <b>${escapeHtml(niche)}</b>
                    <div class="niche-track"><div class="niche-fill" style="width:${pct}%"></div></div>
                    <span style="text-align:right"><b>${cnt}</b> (${pct}%)</span>
                  </div>
                `;
              }).join("") : `<p class="hint">Aún no hay emprendimientos registrados.</p>`}
            </div>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
              <h3 style="margin:0">Actividad reciente de administración</h3>
              <button type="button" class="small-link" data-adm-nav="seguridad">Ver bitácora →</button>
            </div>
            <div class="adm-log-list">
              ${(adm.activityLogs || []).slice(0, 5).map((lg) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(lg.action)}</b>
                    <div class="hint">${escapeHtml(lg.detail || "")}</div>
                  </div>
                  <span class="hint" style="white-space:nowrap">${escapeHtml(lg.date)}</span>
                </div>
              `).join("")}
            </div>
          </div>
        </section>
      `;
    } else if (tab === "usuarios") {
      tabHtml = `
        <section class="card">
          <div class="admin-toolbar">
            <div>
              <h3 style="margin:0">Emprendedoras y cuentas registradas (${filteredAccounts.length})</h3>
              <p class="hint" style="margin:4px 0 0">Mostrando ${filteredAccounts.length} de ${accounts.length} cuentas · Busca por nombre o correo y administra el estado de cada cuenta</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <div class="filters">
                ${["Todos", "Activo", "En Prueba", "Pendiente de pago", "Suspendido", "Inactivo"].map((st) => `
                  <button type="button" class="f ${userStatusFilter === st ? "on" : ""}" data-adm-ufilter="${st}">${st}</button>
                `).join("")}
              </div>
              <input type="text" id="adm-search" class="admin-search" placeholder="Buscar nombre, correo o negocio..." value="${escapeHtml(state.ui.adminSearch || "")}">
              <button type="button" class="cta sm" id="btn-adm-add-biz">+ Registrar usuario</button>
            </div>
          </div>
          <div style="overflow-x:auto">
            <table class="tbl">
              <thead>
                <tr><th>Usuaria / Correo</th><th>Emprendimiento y tipo</th><th>Registro</th><th>Plan asignado</th><th>Estado</th><th>Acciones de cuenta</th></tr>
              </thead>
              <tbody>
                ${filteredAccounts.length ? filteredAccounts.map((a) => `
                  <tr>
                    <td>
                      <b>${escapeHtml(a.owner)}</b>
                      <div class="hint">${escapeHtml(a.email)}</div>
                    </td>
                    <td>
                      <b>${escapeHtml(a.businessName)}</b><br>
                      <span class="chip his" style="margin-top:4px">${escapeHtml(a.type)}</span>
                    </td>
                    <td>${escapeHtml(a.registeredAt || "—")}</td>
                    <td>
                      <select data-adm-acc-plan="${escapeHtml(a.id)}" style="height:36px;min-width:135px">
                        ${Object.keys(adm.plansConfig || { Gratis: 1, "Básico": 1, Pro: 1, Premium: 1 }).map((pl) => `<option value="${escapeHtml(pl)}" ${a.plan === pl ? "selected" : ""}>${escapeHtml(displayPlanName(pl))} ($${getPlanPrice(pl)})</option>`).join("")}
                      </select>
                    </td>
                    <td>
                      <span class="chip ${a.status === "Activo" ? "ok" : a.status === "En Prueba" ? "car" : "pend"}">${escapeHtml(a.status)}</span>
                    </td>
                    <td>
                      <div class="acts">
                        ${a.status !== "Activo"
                          ? `<button type="button" class="cta sm" data-adm-set-status="${escapeHtml(a.id)}:Activo">Activar</button>`
                          : `<button type="button" class="cta ghost sm" data-adm-set-status="${escapeHtml(a.id)}:Suspendido">Suspender</button>`}
                        ${a.status !== "Inactivo"
                          ? `<button type="button" class="cta ghost sm" data-adm-set-status="${escapeHtml(a.id)}:Inactivo">Desactivar</button>`
                          : ""}
                        <button type="button" class="cta ghost sm" style="color:#B42318;border-color:#FECDCA" data-adm-del-user="${escapeHtml(a.email)}">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `).join("") : `<tr><td colspan="6" style="text-align:center;padding:24px" class="hint">No se encontraron usuarios con ese criterio.</td></tr>`}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (tab === "planes") {
      const plansMap = adm.plansConfig || {};
      const coreOrder = ["Gratis", "Básico", "Pro", "Premium"];
      const planKeys = [
        ...coreOrder.filter((k) => plansMap[k]),
        ...Object.keys(plansMap).filter((k) => !coreOrder.includes(k))
      ];
      const changes = adm.planChanges || [];
      tabHtml = `
        <section class="card">
          <div class="admin-toolbar">
            <div>
              <h3 style="margin:0">Editor de planes, tokens y límites</h3>
              <p class="hint" style="margin:4px 0 0">Cada plan define exactamente los tokens, ideas, copys, guiones y redes permitidas en <b>Mi Plan</b> y <b>Crear publicación</b>.</p>
            </div>
            <button type="button" class="cta sm" id="btn-adm-new-plan">+ Crear nuevo plan</button>
          </div>
          <div class="adm-sub-grid">
            ${planKeys.map((pId) => {
              const p = plansMap[pId] || {};
              const defP = PLAN_LIMITS[pId] || PLAN_LIMITS.Gratis;
              const subCount = accounts.filter((a) => (a.plan || "Gratis") === pId).length;
              return `
                <div class="adm-mini-box">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <b>${escapeHtml(p.title || pId)}</b>
                    <span class="chip ${p.active !== false ? "ok" : "pend"}">${p.active !== false ? "Activo" : "Oculto"}</span>
                  </div>
                  <span class="hint">${subCount} cuenta(s) en este plan</span>
                  <label style="font-size:12px">Nombre visible<input type="text" data-plan-field="${escapeHtml(pId)}:title" value="${escapeHtml(p.title || pId)}" style="height:36px"></label>
                  <label style="font-size:12px">Descripción corta<input type="text" data-plan-field="${escapeHtml(pId)}:sub" value="${escapeHtml(p.sub || "")}" style="height:36px"></label>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                    <label style="font-size:12px">Precio ($/mes)<input type="number" min="0" data-plan-field="${escapeHtml(pId)}:price" value="${Number(p.price ?? getPlanPrice(pId))}" style="height:36px"></label>
                    <label style="font-size:12px">Tokens IA / mes<input type="number" min="1000" step="1000" data-plan-field="${escapeHtml(pId)}:tokens" value="${Number(p.tokens ?? defP.tokens ?? 12000)}" style="height:36px"></label>
                    <label style="font-size:12px">Límite ideas<input type="number" min="1" data-plan-field="${escapeHtml(pId)}:ideas" value="${Number(p.ideas ?? defP.ideas ?? 8)}" style="height:36px"></label>
                    <label style="font-size:12px">Límite copys<input type="number" min="1" data-plan-field="${escapeHtml(pId)}:copys" value="${Number(p.copys ?? defP.copys ?? 4)}" style="height:36px"></label>
                    <label style="font-size:12px">Límite guiones<input type="number" min="1" data-plan-field="${escapeHtml(pId)}:scripts" value="${Number(p.scripts ?? defP.scripts ?? 2)}" style="height:36px"></label>
                    <label style="font-size:12px">Máx. redes<input type="number" min="1" max="10" data-plan-field="${escapeHtml(pId)}:networks" value="${Number(p.networks ?? defP.networks ?? 1)}" style="height:36px"></label>
                  </div>
                  <label style="font-size:12px">Funcionalidades incluidas (una por línea)
                    <textarea rows="4" data-plan-field="${escapeHtml(pId)}:features" style="font-size:12px;min-height:82px;line-height:1.4">${escapeHtml((p.features || []).join("\n"))}</textarea>
                  </label>
                  <div class="acts" style="margin-top:4px">
                    <button type="button" class="cta sm" data-adm-save-plan="${escapeHtml(pId)}">Guardar plan</button>
                    ${pId !== "Gratis" ? `<button type="button" class="cta ghost sm" data-adm-toggle-plan="${escapeHtml(pId)}">${p.active !== false ? "Ocultar" : "Activar"}</button>` : ""}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </section>

        <section class="cols">
          <div class="card">
            <div class="admin-toolbar" style="margin-bottom:10px">
              <div>
                <h3 style="margin:0">Suscripciones activas y vencimientos</h3>
                <p class="hint" style="margin:4px 0 0">Seguimiento de vigencia y renovaciones manuales</p>
              </div>
              <button type="button" class="cta ghost sm" id="btn-adm-new-pay">+ Registrar comprobante</button>
            </div>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Emprendimiento</th><th>Plan</th><th>Estado</th><th>Vencimiento</th></tr></thead>
                <tbody>
                  ${accounts.length ? accounts.map((a) => {
                    const isPaidAcc = a.plan && !["Gratis", "Free", "Sin plan"].includes(a.plan);
                    const renParsed = isPaidAcc ? parseEsDate(a.renewalDate) : null;
                    let renBadge = "";
                    if (renParsed) {
                      const nowD = new Date();
                      const todayD = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate(), 0, 0, 0, 0);
                      const dLeft = Math.round((renParsed.getTime() - todayD.getTime()) / 86400000);
                      if (dLeft === 0) renBadge = `<br><span class="chip his" style="font-size:10.5px;margin-top:4px">Vence hoy</span>`;
                      else if (dLeft > 0 && dLeft <= 5) renBadge = `<br><span class="chip pend" style="font-size:10.5px;margin-top:4px">Faltan ${dLeft}d</span>`;
                    }
                    return `
                    <tr>
                      <td><b>${escapeHtml(a.businessName)}</b><br><span class="hint">${escapeHtml(a.owner)}</span></td>
                      <td><span class="chip ${a.plan === "Pro" || a.plan === "Premium" ? "reel" : "car"}">${escapeHtml(displayPlanName(a.plan))} ($${getPlanPrice(a.plan)})</span></td>
                      <td><span class="chip ${a.status === "Activo" ? "ok" : "pend"}">${escapeHtml(a.status)}</span></td>
                      <td>${escapeHtml(a.renewalDate || "—")}${renBadge}</td>
                    </tr>
                  `;
                  }).join("") : `<tr><td colspan="4" class="hint" style="text-align:center;padding:18px">Sin usuarios registrados todavía.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <h3 style="margin:0 0 10px">Historial de cambios de plan y cobros</h3>
            <div class="adm-log-list" style="margin-bottom:14px">
              ${changes.length ? changes.map((c) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(c.businessName)}</b>
                    <div class="hint">${escapeHtml(displayPlanName(c.fromPlan))} → <b>${escapeHtml(displayPlanName(c.toPlan))}</b> · ${escapeHtml(c.actor || "")}</div>
                  </div>
                  <span class="hint">${escapeHtml(c.date)}</span>
                </div>
              `).join("") : `<p class="hint">Sin cambios de plan registrados todavía.</p>`}
            </div>
            <h4 style="margin:0 0 8px;font-size:14px">Comprobantes y pagos recientes (${filteredPayments.length})</h4>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Negocio</th><th>Plan / Monto</th><th>Estado</th><th>Acción</th></tr></thead>
                <tbody>
                  ${filteredPayments.slice(0, 6).map((p) => `
                    <tr>
                      <td><b>${escapeHtml(p.businessName)}</b><br><span class="hint">${escapeHtml(p.date)} · ${escapeHtml(p.method)}</span></td>
                      <td>${escapeHtml(displayPlanName(p.plan))} · <b>$${Number(p.amount).toFixed(0)}</b></td>
                      <td><span class="chip ${p.status === "Pagado" ? "ok" : "pend"}">${escapeHtml(p.status)}</span></td>
                      <td><button type="button" class="cta ghost sm" data-adm-toggle-pay="${escapeHtml(p.id)}">${p.status === "Pagado" ? "Pendiente" : "Confirmar"}</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        ${(() => {
          const pp = adm.payphoneConfig || {};
          const isPpReady = !!(pp.hasToken && pp.storeId && pp.enabled !== false);
          return `
            <section class="card" style="display:flex;flex-direction:column;gap:12px">
              <div class="admin-toolbar" style="margin-bottom:0">
                <div>
                  <h3 style="margin:0">Pasarela de pagos PayPhone (Ecuador)</h3>
                  <p class="hint" style="margin:4px 0 0">Conecta tu cuenta de PayPhone Business (con RUC) para cobrar suscripciones con tarjeta o saldo PayPhone y confirmar pagos automáticamente vía <code>V2/Confirm</code>.</p>
                </div>
                <span class="chip ${isPpReady ? "ok" : "pend"}">${isPpReady ? "🟢 Pasarela activa en línea" : "🟡 Falta Token / StoreID"}</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
                <label style="font-size:13px">StoreID de PayPhone
                  <input type="text" id="adm-pp-store" placeholder="Ej. 00000000-0000-0000-0000-000000000000" value="${escapeHtml(pp.storeId || "")}" style="height:38px">
                </label>
                <label style="font-size:13px">Token de aplicación (${pp.hasToken ? "ya guardado en servidor" : "requerido"})
                  <input type="password" id="adm-pp-token" placeholder="${pp.hasToken ? "•••••••••••••••• (dejar vacío para conservar)" : "Pega aquí tu Bearer Token"}" value="" style="height:38px">
                </label>
                <label style="font-size:13px">IVA aplicable (Ecuador)
                  <select id="adm-pp-tax" style="height:38px">
                    <option value="0" ${Number(pp.taxPct || 0) === 0 ? "selected" : ""}>0% (RIMPE Negocio Popular / exento)</option>
                    <option value="15" ${Number(pp.taxPct || 0) === 15 ? "selected" : ""}>15% (IVA general incluido en precio)</option>
                  </select>
                </label>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
                <label class="opt ${pp.enabled !== false ? "on" : ""}" style="margin:0">
                  <input type="checkbox" id="adm-pp-enabled" ${pp.enabled !== false ? "checked" : ""}>Habilitar cobro automático con PayPhone en Mi Plan
                </label>
                <div class="acts">
                  <button type="button" class="cta ghost sm" id="btn-adm-test-pp">Verificar pasarela</button>
                  <button type="button" class="cta sm" id="btn-adm-save-pp">Guardar configuración PayPhone</button>
                </div>
              </div>
            </section>
          `;
        })()}
      `;
    } else if (tab === "contenido") {
      const categories = adm.categories || [];
      const pillars = adm.contentPillars || [];
      const trends = adm.seedTrends || [];
      tabHtml = `
        <section class="cols">
          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div>
              <h3 style="margin:0">Categorías y especialidades de belleza</h3>
              <p class="hint" style="margin:4px 0 0">Las especialidades activas aquí aparecen automáticamente al configurar el perfil de cada emprendimiento.</p>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;max-height:330px;overflow-y:auto">
              ${categories.map((cat) => `
                <div class="adm-log-row">
                  <div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                      <b>${escapeHtml(cat.name)}</b>
                      <span class="chip ${cat.active !== false ? "ok" : "pend"}">${cat.active !== false ? "Activa" : "Oculta"}</span>
                      <span class="chip his">${escapeHtml(cat.group || "Belleza")}</span>
                    </div>
                    <div class="hint" style="margin-top:3px">${escapeHtml(cat.specialty || "")}</div>
                  </div>
                  <div class="acts">
                    <button type="button" class="cta ghost sm" data-adm-toggle-cat="${escapeHtml(cat.id)}">${cat.active !== false ? "Ocultar" : "Activar"}</button>
                    ${cat.name !== "Otro emprendimiento" ? `<button type="button" class="cta ghost sm" data-adm-del-cat="${escapeHtml(cat.id)}">Quitar</button>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
            <div style="display:grid;grid-template-columns:1fr 130px;gap:8px">
              <input type="text" id="adm-cat-name" placeholder="Nueva especialidad (ej. Micropigmentación)" style="height:38px">
              <select id="adm-cat-group" style="height:38px">
                <option value="Belleza">Belleza</option>
                <option value="Cuidado personal">Cuidado personal</option>
                <option value="General">General</option>
              </select>
            </div>
            <input type="text" id="adm-cat-spec" placeholder="Descripción breve de servicios sugeridos..." style="height:38px">
            <div><button type="button" class="cta sm" id="btn-adm-add-cat">+ Agregar categoría</button></div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div>
              <h3 style="margin:0">Pilares de contenido y recursos para usuarias</h3>
              <p class="hint" style="margin:4px 0 0">Define los pilares base que orientan el calendario editorial y verifica los módulos activos.</p>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${pillars.map((pil) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(pil.name)}</b>
                    <div class="hint">${escapeHtml(pil.desc)}</div>
                  </div>
                  <button type="button" class="cta ghost sm" data-adm-toggle-pillar="${escapeHtml(pil.id)}">${pil.active !== false ? "Activo" : "Pausado"}</button>
                </div>
              `).join("")}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <input type="text" id="adm-pil-name" placeholder="Nuevo pilar (ej. Testimonios)" style="height:38px">
              <input type="text" id="adm-pil-desc" placeholder="Enfoque breve del pilar" style="height:38px">
            </div>
            <div><button type="button" class="cta sm" id="btn-adm-add-pillar">+ Agregar pilar</button></div>
            <div class="adm-mini-box" style="margin-top:4px">
              <b>Recursos disponibles en la plataforma</b>
              <div class="kv"><span>Plantillas de calendario e ideas activas</span><span><b>${trends.filter((t) => t.active !== false).length} activas</b></span></div>
              <div class="kv"><span>Banco visual por especialidad</span><span><b>7 galerías listas</b></span></div>
              <div class="kv"><span>Herramientas de publicación</span><span><b>Mejores horarios + Almacén + WhatsApp</b></span></div>
            </div>
          </div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;gap:12px">
          <div>
            <h3 style="margin:0">Plantillas de contenido, ideas y recomendaciones</h3>
            <p class="hint" style="margin:4px 0 0">Las ideas visibles aquí se muestran directamente en <b>Mi Estrategia</b> de las emprendedoras según su especialidad.</p>
          </div>
          <div class="adm-sub-grid">
            ${trends.map((tr) => `
              <div class="adm-mini-box">
                <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">
                  <span class="chip reel">${escapeHtml(tr.niche)}</span>
                  <span class="chip car">${escapeHtml(tr.tag)}</span>
                </div>
                <b>${escapeHtml(tr.title)}</b>
                <div class="hint">${escapeHtml(tr.action)}</div>
                <div class="acts" style="margin-top:auto;padding-top:6px">
                  <button type="button" class="cta ghost sm" data-adm-toggle-trend="${escapeHtml(tr.id)}">${tr.active !== false ? "Visible" : "Oculta"}</button>
                  <button type="button" class="cta ghost sm" data-adm-del-trend="${escapeHtml(tr.id)}">Eliminar</button>
                </div>
              </div>
            `).join("")}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
            <select id="tr-niche" style="height:40px">
              <option value="Todos">Todos los nichos</option>
              ${getAvailableBusinessTypes().map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}
            </select>
            <input type="text" id="tr-tag" placeholder="Etiqueta (ej. Audio viral · 15 s)" style="height:40px">
          </div>
          <input type="text" id="tr-title" placeholder="Idea, plantilla o recomendación de la semana..." style="height:40px">
          <input type="text" id="tr-action" placeholder="Cómo grabarlo o publicarlo (plano, duración y CTA)..." style="height:40px">
          <div><button type="button" class="cta sm" id="btn-adm-add-trend">+ Publicar plantilla / idea</button></div>
        </section>
      `;
    } else if (tab === "ia") {
      const killOn = !!adm.aiControl?.killSwitch;
      const errLogs = adm.aiErrorLogs || [];
      const sortedUsage = accounts
        .map((a, idx) => ({ ...a, _tokens: getAccTokens(a, idx), _scripts: getAccScripts(a, idx) }))
        .sort((a, b) => b._tokens - a._tokens);
      const plansMap = adm.plansConfig || {};

      tabHtml = `
        <section class="kpi-grid">
          <div class="kpi-card">
            <span class="lbl">Guiones generados</span>
            <span class="kpi-val">${totalScripts}</span>
            <span class="hint">Acumulado en cuentas registradas</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Consumo de tokens IA</span>
            <span class="kpi-val">${totalTokens.toLocaleString("es-EC")}</span>
            <span class="hint">Gasto mensual est.: $${Number(adm.aiControl?.apiSpendMonthUsd || 0).toFixed(2)} USD</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Errores de generación</span>
            <span class="kpi-val">${errLogs.length}</span>
            <span class="hint">Registrados en bitácora del servidor</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Cuentas con límite IA</span>
            <span class="kpi-val">${accounts.filter((a) => a.aiLimited).length}</span>
            <span class="hint">Control preventivo por cuenta</span>
          </div>
        </section>

        <section class="cols">
          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div>
              <h3 style="margin:0">Instrucciones generales del asistente</h3>
              <p class="hint" style="margin:4px 0 0">Estas directrices se envían automáticamente a Gemini en cada generación de guion o plan.</p>
            </div>
            <textarea id="adm-ai-sys-prompt" class="adm-prompt-box" placeholder="Ej. Mantén un tono cercano, profesional y enfocado en reservas por WhatsApp...">${escapeHtml(adm.aiControl?.systemInstructions || "")}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <label style="font-size:13px;display:flex;align-items:center;gap:8px">Presupuesto mensual ref. ($)
                <input type="number" id="adm-ai-budget" value="${Number(adm.aiControl?.monthlyBudgetUsd || 18)}" min="1" style="width:95px;height:36px">
              </label>
              <button type="button" class="cta sm" id="btn-adm-save-ai-cfg">Guardar instrucciones IA</button>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <div>
              <h3 style="margin:0">Límites de generación por plan</h3>
              <p class="hint" style="margin:4px 0 0">Define cuántas ideas, copys y guiones puede generar cada nivel al mes.</p>
            </div>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Plan</th><th>Tokens</th><th>Ideas</th><th>Copys</th><th>Guiones</th></tr></thead>
                <tbody>
                  ${Object.keys(plansMap).map((pId) => {
                    const p = plansMap[pId] || {};
                    const defP = PLAN_LIMITS[pId] || PLAN_LIMITS.Gratis;
                    return `
                      <tr>
                        <td><b>${escapeHtml(p.title || pId)}</b></td>
                        <td><input type="number" min="1000" step="1000" data-ai-lim="${escapeHtml(pId)}:tokens" value="${Number(p.tokens ?? defP.tokens ?? 12000)}" style="width:90px;height:34px"></td>
                        <td><input type="number" min="1" data-ai-lim="${escapeHtml(pId)}:ideas" value="${Number(p.ideas ?? 8)}" style="width:70px;height:34px"></td>
                        <td><input type="number" min="1" data-ai-lim="${escapeHtml(pId)}:copys" value="${Number(p.copys ?? 4)}" style="width:70px;height:34px"></td>
                        <td><input type="number" min="1" data-ai-lim="${escapeHtml(pId)}:scripts" value="${Number(p.scripts ?? 2)}" style="width:70px;height:34px"></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
            <div><button type="button" class="cta sm" id="btn-adm-save-ai-limits">Aplicar límites a planes</button></div>
          </div>
        </section>

        <section class="cols">
          <div class="card">
            <h3 style="margin:0 0 10px">Consumo por cuenta (sin acceso a textos privados)</h3>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Negocio</th><th>Plan</th><th>Guiones</th><th>Tokens</th><th>Control</th></tr></thead>
                <tbody>
                  ${sortedUsage.length ? sortedUsage.map((a) => `
                    <tr>
                      <td><b>${escapeHtml(a.businessName)}</b><br><span class="hint">${escapeHtml(a.owner)}</span></td>
                      <td><span class="chip car">${escapeHtml(displayPlanName(a.plan))}</span></td>
                      <td>${a._scripts}</td>
                      <td><b>${a._tokens.toLocaleString("es-EC")}</b></td>
                      <td><button type="button" class="cta ghost sm" data-adm-limit-ai="${escapeHtml(a.id)}">${a.aiLimited ? "Reactivar IA" : "Limitar IA"}</button></td>
                    </tr>
                  `).join("") : `<tr><td colspan="5" class="hint" style="text-align:center;padding:18px">Sin cuentas registradas todavía.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px">
              <h3 style="margin:0">Errores de generación registrados</h3>
              ${errLogs.length ? `<button type="button" class="cta ghost sm" id="btn-adm-clear-ai-err">Limpiar</button>` : ""}
            </div>
            <div class="adm-log-list">
              ${errLogs.length ? errLogs.map((er) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(er.context)} · ${escapeHtml(er.businessName)}</b>
                    <div class="hint">${escapeHtml(er.detail)}</div>
                  </div>
                  <span class="hint">${escapeHtml(er.date)}</span>
                </div>
              `).join("") : `<p class="hint">Sin errores de generación registrados.</p>`}
            </div>
          </div>
        </section>
      `;
    } else if (tab === "soporte") {
      const tickets = adm.supportTickets || [];
      const filteredTickets = tickets.filter((t) => {
        const okSt = ticketFilter === "Todos" || t.status === ticketFilter;
        const okCat = ticketCatFilter === "Todas" || t.category === ticketCatFilter;
        return okSt && okCat;
      });
      const valRows = adm.validationFeedback || [];
      const surveys = adm.cancellationSurveys || [];

      tabHtml = `
        <section class="cols">
          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <div class="admin-toolbar" style="margin-bottom:0">
              <div>
                <h3 style="margin:0">Consultas, errores y solicitudes (${filteredTickets.length})</h3>
                <p class="hint" style="margin:4px 0 0">Gestiona dudas, reportes técnicos, solicitudes de ayuda y sugerencias de mejora</p>
              </div>
              <button type="button" class="cta ghost sm" id="btn-adm-new-ticket">+ Registrar solicitud</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">
              <div class="filters">
                ${["Todos", "Abierto", "En revisión", "Resuelto"].map((st) => `
                  <button type="button" class="f ${ticketFilter === st ? "on" : ""}" data-adm-tfilter="${st}">${st}</button>
                `).join("")}
              </div>
              <select id="adm-tcat-filter" style="height:36px;width:auto">
                ${["Todas", "Consulta", "Error", "Solicitud de ayuda", "Sugerencia", "Facturación", "Soporte técnico"].map((c) => `
                  <option value="${c}" ${ticketCatFilter === c ? "selected" : ""}>${c}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px">
              ${filteredTickets.length ? filteredTickets.map((t) => `
                <div class="ticket-card">
                  <div class="ticket-head">
                    <div>
                      <span class="chip ${t.status === "Resuelto" ? "ok" : "pend"}">${escapeHtml(t.status)}</span>
                      <span class="chip car" style="margin-left:4px">${escapeHtml(t.category)}</span>
                      <div style="margin-top:6px"><b>${escapeHtml(t.id)} · ${escapeHtml(t.subject)}</b></div>
                      <span class="hint">${escapeHtml(t.businessName)} (${escapeHtml(t.owner)}) · ${escapeHtml(t.date)}</span>
                    </div>
                    <select data-adm-ticket-status="${escapeHtml(t.id)}" style="height:36px;width:auto">
                      ${["Abierto", "En revisión", "Resuelto"].map((st) => `<option value="${st}" ${t.status === st ? "selected" : ""}>${st}</option>`).join("")}
                    </select>
                  </div>
                  <p style="margin:0;font-size:14px">${escapeHtml(t.message)}</p>
                  ${t.reply ? `<div class="tip" style="margin:0"><b>Respuesta admin:</b> ${escapeHtml(t.reply)}</div>` : ""}
                  <div style="display:flex;gap:8px">
                    <input type="text" id="tck-reply-${escapeHtml(t.id)}" placeholder="Escribir respuesta para ${escapeHtml(t.owner)}..." value="${escapeHtml(t.reply || "")}" style="height:38px">
                    <button type="button" class="cta sm" data-adm-reply-ticket="${escapeHtml(t.id)}">Responder</button>
                  </div>
                </div>
              `).join("") : `<p class="hint">No hay solicitudes en este filtro.</p>`}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Sugerencias y validación de usuarias (${valRows.length})</h3>
                <p class="hint" style="margin:4px 0 0">Evaluaciones de utilidad y facilidad de uso enviadas desde la plataforma</p>
              </div>
              ${valRows.length ? `<button type="button" class="cta ghost sm" id="btn-adm-export-val">Exportar encuestas (.xlsx)</button>` : ""}
            </div>
            <div class="adm-log-list">
              ${valRows.length ? valRows.map((v) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(v.businessName)} (${escapeHtml(v.type)})</b>
                    <div class="hint">Utilidad: ${v.utility}/5 · Facilidad: ${v.ease}/5</div>
                    ${v.comment ? `<div style="margin-top:4px">${escapeHtml(v.comment)}</div>` : ""}
                  </div>
                  <span class="hint">${escapeHtml(v.date || "")}</span>
                </div>
              `).join("") : `<p class="hint">Aún no se han enviado encuestas de validación desde cuentas de usuario.</p>`}
            </div>

            <h4 style="margin:8px 0 0;font-size:14px">Motivos de baja o cambio de plan (${surveys.length})</h4>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Negocio</th><th>Motivo</th><th>Fecha</th></tr></thead>
                <tbody>
                  ${surveys.map((s) => `
                    <tr>
                      <td><b>${escapeHtml(s.businessName)}</b><br><span class="hint">Ex ${escapeHtml(displayPlanName(s.plan))}</span></td>
                      <td><b>${escapeHtml(s.reason)}</b>${s.detail ? `<br><span class="hint">${escapeHtml(s.detail)}</span>` : ""}</td>
                      <td>${escapeHtml(s.date)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      `;
    } else {
      const pInfo = adm.platformInfo || {};
      const sec = adm.securityPolicy || {};
      const adminsList = adm.adminEmails || ADMIN_EMAILS;
      const logs = adm.activityLogs || [];
      const sm = adm.smtpConfig || {};
      const ejs = adm.integrations || {};
      const wa = adm.whatsappConfig || {};
      const ig = adm.instagramConfig || {};
      const smtpReady = !!(sm.host && sm.user && sm.hasPassword && sm.enabled !== false);
      const ejsReady = !!(ejs.emailjsServiceId && ejs.emailjsTemplateId && ejs.emailjsPublicKey);
      const waReady = !!(wa.phoneId && wa.hasToken && wa.enabled !== false);
      const igReady = !!(ig.appId && ig.hasSecret && ig.enabled !== false);
      const dbOk = !!runtimeDbStatus.connected;

      const secTab = ["plataforma", "correos", "mensajeria", "actividad"].includes(state.ui.adminSecSubTab)
        ? state.ui.adminSecSubTab
        : "plataforma";
      const secTabs = [
        { id: "plataforma", label: "Plataforma y privacidad" },
        { id: "correos", label: "Correos de verificación" },
        { id: "mensajeria", label: "WhatsApp e Instagram" },
        { id: "actividad", label: `Historial (${logs.length})` }
      ];

      let secBody = "";
      if (secTab === "plataforma") {
        secBody = `
          <section class="cols">
            <div class="card" style="display:flex;flex-direction:column;gap:12px">
              <div>
                <h3 style="margin:0">Identidad de PlanConect</h3>
                <p class="hint" style="margin:4px 0 0">Nombre público, lema, correo oficial e inicio con Google.</p>
              </div>
              <label style="font-size:13px">Nombre de la plataforma<input type="text" id="adm-pf-name" value="${escapeHtml(pInfo.name || "PlanConect")}" style="height:38px"></label>
              <label style="font-size:13px">Lema / propósito<input type="text" id="adm-pf-tagline" value="${escapeHtml(pInfo.tagline || "")}" style="height:38px"></label>
              <label style="font-size:13px">Alcance geográfico<input type="text" id="adm-pf-city" value="${escapeHtml(pInfo.cityScope || "Ecuador")}" style="height:38px"></label>
              <label style="font-size:13px">Correo oficial de contacto<input type="email" id="adm-int-from" value="${escapeHtml(adm.integrations?.fromEmail || pInfo.contactEmail || "soporte@planconect.com")}" style="height:38px"></label>
              <label style="font-size:13px">Google OAuth Client ID<input type="text" id="adm-int-gclient" value="${escapeHtml(adm.integrations?.googleClientId || "")}" style="height:38px"></label>
              <div><button type="button" class="cta sm" id="btn-adm-save-platform">Guardar datos generales</button></div>
            </div>

            <div class="card" style="display:flex;flex-direction:column;gap:12px">
              <div>
                <h3 style="margin:0">Privacidad, accesos y base de datos</h3>
                <p class="hint" style="margin:4px 0 0">Cuentas administradoras, reglas de registro y respaldo del sistema.</p>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px">
                ${adminsList.map((em) => `
                  <div class="adm-log-row">
                    <span>🛡️ <b>${escapeHtml(em)}</b></span>
                    ${ADMIN_EMAILS.includes(em.toLowerCase())
                      ? `<span class="chip ok">Principal</span>`
                      : `<button type="button" class="cta ghost sm" data-adm-del-admin="${escapeHtml(em)}">Quitar</button>`}
                  </div>
                `).join("")}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <input type="email" id="adm-new-admin-email" placeholder="nuevo.admin@planconect.ec" style="height:38px;flex:1;min-width:180px">
                <button type="button" class="cta sm" id="btn-adm-add-admin">+ Autorizar</button>
              </div>
              <label class="opt ${sec.requireEmailCode !== false ? "on" : ""}">
                <input type="checkbox" id="sec-req-code" ${sec.requireEmailCode !== false ? "checked" : ""}>Exigir verificación por código de correo al registrarse
              </label>
              <label class="opt ${sec.privacyHidePasswords !== false ? "on" : ""}">
                <input type="checkbox" id="sec-hide-pass" ${sec.privacyHidePasswords !== false ? "checked" : ""}>Ocultar contraseñas y proteger contenido privado de cada cuenta
              </label>
              <div class="notice-box" style="margin:0;font-size:13px">
                <b>Base de datos MySQL Hostinger:</b> ${escapeHtml(runtimeDbStatus.detail || "Sin verificar")}
              </div>
              <div class="acts" style="flex-wrap:wrap">
                <button type="button" class="cta ghost sm" id="btn-adm-check-db">Probar BD</button>
                <button type="button" class="cta ghost sm" id="btn-adm-sync-db">Sincronizar</button>
                <button type="button" class="cta sm" id="btn-adm-backup-json">Descargar respaldo (.json)</button>
              </div>
            </div>
          </section>
        `;
      } else if (secTab === "correos") {
        secBody = `
          <section class="card" style="display:flex;flex-direction:column;gap:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Correos de verificación (SMTP Hostinger)</h3>
                <p class="hint" style="margin:4px 0 0">Envía los códigos de 6 dígitos desde tu buzón oficial con firma DKIM/SPF para llegar directo a <b>Bandeja de entrada</b>.</p>
              </div>
              <span class="chip ${smtpReady || ejsReady ? "ok" : "car"}">${smtpReady ? "SMTP autenticado activo" : (ejsReady ? "EmailJS activo" : "Solo PHP mail() básico")}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
              <label style="font-size:13px">Servidor SMTP (Hostinger)
                <input type="text" id="adm-smtp-host" placeholder="smtp.hostinger.com" value="${escapeHtml(sm.host || "smtp.hostinger.com")}" style="height:38px">
              </label>
              <label style="font-size:13px">Puerto SMTP
                <input type="number" id="adm-smtp-port" min="1" max="65535" value="${Number(sm.port || 465)}" style="height:38px">
              </label>
              <label style="font-size:13px">Cifrado
                <select id="adm-smtp-secure" style="height:38px">
                  <option value="ssl" ${(sm.secure || "ssl") === "ssl" ? "selected" : ""}>SSL (puerto 465 · recomendado)</option>
                  <option value="tls" ${sm.secure === "tls" ? "selected" : ""}>STARTTLS (puerto 587)</option>
                  <option value="none" ${sm.secure === "none" ? "selected" : ""}>Sin cifrado</option>
                </select>
              </label>
              <label style="font-size:13px">Usuario / Correo SMTP
                <input type="email" id="adm-smtp-user" placeholder="no_reply@planconect.com" value="${escapeHtml(sm.user || "")}" style="height:38px">
              </label>
              <label style="font-size:13px">Contraseña del correo SMTP
                <input type="password" id="adm-smtp-pass" placeholder="${sm.hasPassword ? "•••••••••••• (guardada en servidor)" : "Contraseña de tu buzón Hostinger"}" value="" style="height:38px">
              </label>
              <label style="font-size:13px">Correo remitente visible (From)
                <input type="email" id="adm-smtp-from" placeholder="no_reply@planconect.com" value="${escapeHtml(sm.fromEmail || sm.user || adm.integrations?.fromEmail || "no-reply@planconect.com")}" style="height:38px">
              </label>
            </div>
            <label class="opt ${sm.enabled !== false ? "on" : ""}" style="margin:0">
              <input type="checkbox" id="adm-smtp-enabled" ${sm.enabled !== false ? "checked" : ""}>Usar SMTP autenticado al enviar códigos de verificación
            </label>
            <details style="border:1px solid var(--border);border-radius:12px;padding:10px 12px">
              <summary style="cursor:pointer;font-size:13px;font-weight:600">Respaldo opcional con EmailJS (solo si no usas buzón SMTP)</summary>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px">
                <label style="font-size:13px">EmailJS Service ID
                  <input type="text" id="adm-int-ejs-svc" placeholder="service_xxxxxxx" value="${escapeHtml(ejs.emailjsServiceId || "")}" style="height:38px">
                </label>
                <label style="font-size:13px">EmailJS Template ID
                  <input type="text" id="adm-int-ejs-tpl" placeholder="template_xxxxxxx" value="${escapeHtml(ejs.emailjsTemplateId || "")}" style="height:38px">
                </label>
                <label style="font-size:13px">EmailJS Public Key
                  <input type="text" id="adm-int-ejs-pub" placeholder="public_xxxxxxxxxxxx" value="${escapeHtml(ejs.emailjsPublicKey || "")}" style="height:38px">
                </label>
              </div>
            </details>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button type="button" class="cta sm" id="btn-adm-save-smtp">Guardar correo SMTP / EmailJS</button>
              <input type="email" id="adm-smtp-test-email" placeholder="Correo destino de prueba" value="${escapeHtml(state.session?.email || "")}" style="height:36px;max-width:240px">
              <button type="button" class="cta ghost sm" id="btn-adm-test-smtp">Enviar correo de prueba</button>
            </div>
          </section>
        `;
      } else if (secTab === "mensajeria") {
        secBody = `
          <section class="card" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">WhatsApp automático (Meta Cloud API)</h3>
                <p class="hint" style="margin:4px 0 0">Envía recordatorios programados como <i>"Hola, no te olvides de que hoy a las 19:00 debes publicar..."</i>.</p>
              </div>
              <span class="chip ${waReady ? "ok" : "car"}">${waReady ? "Producción activa" : "Faltan credenciales Meta"}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
              <label style="font-size:13px">Phone Number ID (Meta Developers)
                <input type="text" id="adm-wa-phone-id" placeholder="Ej. 1587261197795014" value="${escapeHtml(wa.phoneId || "")}" style="height:38px">
              </label>
              <label style="font-size:13px">Access Token permanente
                <input type="password" id="adm-wa-token" placeholder="${wa.hasToken ? "•••••••••••••••• (guardado en servidor)" : "Pega tu Token de Meta aquí"}" value="" style="height:38px">
              </label>
              <label style="font-size:13px">Plantilla aprobada en Meta
                <input type="text" id="adm-wa-tpl" placeholder="recordatorio_publicacion" value="${escapeHtml(wa.templateName || "recordatorio_publicacion")}" style="height:38px">
              </label>
              <label style="font-size:13px">Idioma de la plantilla
                <select id="adm-wa-lang" style="height:38px">
                  <option value="es" ${(wa.templateLang || "es") === "es" ? "selected" : ""}>Español (es)</option>
                  <option value="es_EC" ${wa.templateLang === "es_EC" ? "selected" : ""}>Español Ecuador (es_EC)</option>
                  <option value="en_US" ${wa.templateLang === "en_US" ? "selected" : ""}>Inglés (en_US · para hello_world)</option>
                </select>
              </label>
              <label style="font-size:13px">WhatsApp Business ID (WABA)
                <input type="text" id="adm-wa-waba-id" placeholder="Opcional" value="${escapeHtml(wa.wabaId || "")}" style="height:38px">
              </label>
              <label style="font-size:13px">Clave Cron / Webhook automática
                <input type="password" id="adm-wa-cron-secret" placeholder="${wa.hasCronSecret ? "•••••••• (guardada en servidor)" : "Déjalo vacío para autogenerar"}" value="" style="height:38px">
              </label>
            </div>
            <label class="opt ${wa.enabled !== false ? "on" : ""}" style="margin:0">
              <input type="checkbox" id="adm-wa-enabled" ${wa.enabled !== false ? "checked" : ""}>Habilitar envío automático de recordatorios por WhatsApp
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button type="button" class="cta sm" id="btn-adm-save-wa">Guardar WhatsApp API</button>
              <input type="text" id="adm-wa-test-phone" placeholder="Número prueba (ej. 0991234567)" style="height:36px;max-width:220px">
              <button type="button" class="cta ghost sm" id="btn-adm-test-wa">Enviar prueba</button>
              <button type="button" class="cta ghost sm" id="btn-adm-wa-webhook-logs">Ver entrega real</button>
              <button type="button" class="cta ghost sm" id="btn-adm-run-wa-cron">Ejecutar envíos pendientes</button>
            </div>
            <div id="adm-wa-test-result" class="notice-box" style="margin:0;font-size:12.5px;display:none"></div>
            <details style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;font-size:12.5px">
              <summary style="cursor:pointer;font-weight:600">Ver enlaces técnicos (Cron Hostinger y Webhook Meta)</summary>
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px">
                <div><b>Cron automático (cada 5 min):</b> <code>https://planconect.com/api/whatsapp.php?action=run_cron&amp;key=TU_CLAVE_CRON</code></div>
                <div><b>Webhook Meta (campo <code>messages</code>):</b> <code>https://planconect.com/api/whatsapp.php</code> · Token: tu <b>Clave Cron</b></div>
              </div>
            </details>
          </section>

          <section class="card" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Publicación automática en Instagram (Meta OAuth)</h3>
                <p class="hint" style="margin:4px 0 0">Permite a las cuentas <b>Plan Premium</b> vincular Instagram Profesional y programar publicaciones.</p>
              </div>
              <span class="chip ${igReady ? "ok" : "car"}">${igReady ? "OAuth listo" : "Faltan credenciales Instagram"}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
              <label style="font-size:13px">Meta App ID (Configuración básica)
                <input type="text" id="adm-ig-app-id" placeholder="Ej. 1217025587896258" value="${escapeHtml(ig.appId || "")}" style="height:38px">
              </label>
              <label style="font-size:13px">ID de configuración (config_id)
                <input type="text" id="adm-ig-config-id" placeholder="Ej. 1957861738924786" value="${escapeHtml(ig.configId || "")}" style="height:38px">
              </label>
              <label style="font-size:13px">Meta App Secret
                <input type="password" id="adm-ig-app-secret" placeholder="${ig.hasSecret ? "•••••••••••••••• (guardado en servidor)" : "Pega tu App Secret aquí"}" value="" style="height:38px">
              </label>
            </div>
            <label class="opt ${ig.enabled !== false ? "on" : ""}" style="margin:0">
              <input type="checkbox" id="adm-ig-enabled" ${ig.enabled !== false ? "checked" : ""}>Habilitar conexión y programación automática con Instagram
            </label>
            <div class="acts" style="flex-wrap:wrap">
              <button type="button" class="cta sm" id="btn-adm-save-ig">Guardar Instagram API</button>
              <button type="button" class="cta ghost sm" id="btn-adm-test-ig">Verificar configuración</button>
              <button type="button" class="cta ghost sm" id="btn-adm-run-ig-cron">Publicar pendientes ahora</button>
            </div>
            <details style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;font-size:12.5px">
              <summary style="cursor:pointer;font-weight:600">Ver enlaces técnicos (OAuth Meta y Cron)</summary>
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px">
                <div><b>URL de redirección OAuth:</b> <code>https://planconect.com/api/instagram.php?action=callback</code></div>
                <div><b>Cron automático (cada 5 min):</b> <code>https://planconect.com/api/instagram.php?action=run_cron&amp;key=TU_CLAVE_CRON</code></div>
              </div>
            </details>
          </section>
        `;
      } else {
        secBody = `
          <section class="card">
            <h3 style="margin:0 0 10px">Historial de actividad administrativa</h3>
            <div class="adm-log-list">
              ${logs.length ? logs.map((lg) => `
                <div class="adm-log-row">
                  <div>
                    <b>${escapeHtml(lg.action)}</b> · <span class="hint">${escapeHtml(lg.actor || "Admin")}</span>
                    <div class="hint">${escapeHtml(lg.detail || "")}</div>
                  </div>
                  <span class="hint" style="white-space:nowrap">${escapeHtml(lg.date)}</span>
                </div>
              `).join("") : `<div class="hint" style="padding:12px 0">Aún no hay movimientos administrativos registrados.</div>`}
            </div>
          </section>
        `;
      }

      tabHtml = `
        <section class="card" style="padding:14px 16px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <span class="chip ${dbOk ? "ok" : "pend"}">${dbOk ? "BD MySQL conectada" : "BD pendiente"}</span>
              <span class="chip ${smtpReady || ejsReady ? "ok" : "car"}">${smtpReady ? "Correo SMTP listo" : (ejsReady ? "EmailJS listo" : "Correo básico")}</span>
              <span class="chip ${waReady ? "ok" : "car"}">${waReady ? "WhatsApp activo" : "WhatsApp pendiente"}</span>
              <span class="chip ${igReady ? "ok" : "car"}">${igReady ? "Instagram OAuth listo" : "Instagram pendiente"}</span>
            </div>
          </div>
          <div class="subtabs">
            ${secTabs.map((t) => `<button type="button" class="f ${secTab === t.id ? "on" : ""}" data-sec-subtab="${t.id}">${t.label}</button>`).join("")}
          </div>
        </section>
        ${secBody}
      `;
    }

    return `
      <div class="top">
        <div>
          <p class="eyebrow">${escapeHtml(admHead.eyebrow)}</p>
          <h1>${escapeHtml(admHead.title)}</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-adm-export">Exportar resumen (.xlsx)</button>
          <button class="cta ghost" type="button" data-nav="panel">Vista emprendedora</button>
        </div>
      </div>

      ${tabHtml}
    `;
  }

  function renderMiEstrategia() {
    const sub = state.ui.strategySubTab || "estrategia";
    const lockTag = hasCompetitorAnalysisAccess() ? "" : " 🔒";
    const tabs = [
      { id: "estrategia", label: "Estrategia y mezcla" },
      { id: "competencia", label: `Análisis de competencia${lockTag}` },
      { id: "diagnostico", label: "Diagnóstico del negocio" }
    ];
    if (sub === "lineas") {
      return `
        <div style="margin-bottom:-12px">
          <button type="button" class="cta ghost sm" data-strat-subtab="estrategia">← Volver a Mi Estrategia</button>
        </div>
        ${renderLineas()}
      `;
    }
    const subBody = sub === "diagnostico"
      ? renderDiagnostico()
      : (sub === "competencia" ? renderCompetencia() : renderEstrategia());
    return `
      <div class="subtabs">
        ${tabs.map((t) => `<button type="button" class="f ${sub === t.id ? "on" : ""}" data-strat-subtab="${t.id}">${t.label}</button>`).join("")}
      </div>
      ${subBody}
    `;
  }

  function renderHerramientas() {
    const sub = state.ui.toolsSubTab === "seguimiento" ? "seguimiento" : "activos";
    const tabs = [
      { id: "activos", label: "Almacén visual" },
      { id: "seguimiento", label: "Seguimiento de resultados" }
    ];
    const subBody = sub === "seguimiento" ? renderSeguimiento() : renderActivos();
    return `
      <div class="subtabs">
        ${tabs.map((t) => `<button type="button" class="f ${sub === t.id ? "on" : ""}" data-tools-subtab="${t.id}">${t.label}</button>`).join("")}
      </div>
      ${subBody}
    `;
  }

  // ==================== RENDER & EVENT BINDING ====================

  function render() {
    document.body.classList.toggle("dark", !!(state.ui && state.ui.darkMode));
    const app = document.getElementById("app");
    if (currentRoute === "diagnostico" || currentRoute === "lineas") {
      state.ui.strategySubTab = currentRoute;
    } else if (currentRoute === "activos" || currentRoute === "seguimiento") {
      state.ui.toolsSubTab = currentRoute;
    } else if (currentRoute === "historial") {
      currentRoute = "planes";
    }
    if (currentRoute === "bio") currentRoute = "bienvenida";
    const meta = ROUTE_META[currentRoute] || ROUTE_META.panel;
    document.title = `${meta.title} · PlanConect`;

    if (meta.adminOnly && state.session.role !== "admin") {
      currentRoute = "panel";
    }

    if (!meta.auth) {
      if (currentRoute === "bienvenida") app.innerHTML = renderBienvenida();
      else if (currentRoute === "login") app.innerHTML = renderLogin();
      else if (currentRoute === "registro") app.innerHTML = renderRegistro();
      else if (currentRoute === "google-auth") app.innerHTML = renderGoogleAuth();
      else if (currentRoute === "verificar-correo") app.innerHTML = renderVerificarCorreo();
      else if (currentRoute === "recuperar") app.innerHTML = renderRecuperar();
      else if (currentRoute === "bio") app.innerHTML = renderBio();
      else app.innerHTML = renderOnboarding();
    } else {
      let body = "";
      switch (currentRoute) {
        case "panel": body = renderPanel(); break;
        case "mi-negocio": body = renderMiNegocio(); break;
        case "diagnostico":
        case "estrategia":
        case "lineas":
          body = renderMiEstrategia(); break;
        case "calendario": body = renderCalendario(); break;
        case "generador": body = renderGenerador(); break;
        case "herramientas":
        case "activos":
        case "seguimiento":
        case "historial":
          body = renderHerramientas(); break;
        case "planes": body = renderPlanes(); break;
        case "admin": body = renderAdmin(); break;
        default: body = renderPanel();
      }
      const isAdminConsole = state.session.role === "admin" && currentRoute === "admin";
      const showGoPro = !!state.business?.profileCompleted && currentRoute !== "planes" && currentRoute !== "admin" && state.subscription !== "Premium";
      const fabLabel = (state.subscription === "Pro" || state.subscription === "Emprendedor") ? "✨ Subir a Premium" : "✨ Mejorar mi plan";
      const fabHtml = showGoPro ? `<button type="button" class="go-pro-fab" id="btn-go-pro" data-nav="planes">${fabLabel}</button>` : "";
      app.innerHTML = `<div class="shell ${isAdminConsole ? "shell-admin" : ""}">${renderSidebar()}<main class="main">${body}</main></div>${fabHtml}`;
    }

    bindCommonEvents();
    bindRouteEvents();
  }

  function bindCommonEvents() {
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        state.ui.accountMenuOpen = false;
        const dest = el.getAttribute("data-nav");
        if (dest === "calendario") state.ui.showHeatmapView = false;
        if (dest === "generador") generatorPinnedInSession = false;
        if (dest === "admin" && !state.ui.adminTab) state.ui.adminTab = "general";
        navigate(dest);
      });
    });

    document.querySelectorAll("[data-adm-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        state.ui.accountMenuOpen = false;
        state.ui.adminTab = el.getAttribute("data-adm-nav") || "general";
        saveState();
        if (currentRoute !== "admin") navigate("admin");
        else render();
      });
    });

    const accMenuBtn = document.getElementById("btn-account-menu");
    if (accMenuBtn) {
      accMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.ui.accountMenuOpen = !state.ui.accountMenuOpen;
        render();
      });
    }

    document.querySelectorAll("[data-toggle-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.darkMode = !state.ui.darkMode;
        state.ui.accountMenuOpen = false;
        saveState();
        render();
      });
    });

    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        state.ui.accountMenuOpen = false;
        state.session.loggedIn = false;
        saveState();
        showToast("Sesión cerrada");
        navigate("bienvenida");
      });
    }
  }

  function bindRouteEvents() {
    document.querySelectorAll("[data-strat-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.strategySubTab = btn.getAttribute("data-strat-subtab") || "estrategia";
        currentRoute = "estrategia";
        saveState();
        render();
      });
    });
    document.querySelectorAll("[data-tools-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.toolsSubTab = btn.getAttribute("data-tools-subtab") || "activos";
        currentRoute = "herramientas";
        saveState();
        render();
      });
    });

    if (currentRoute === "bienvenida") bindBienvenidaEvents();
    else if (currentRoute === "login") bindLoginEvents();
    else if (currentRoute === "registro") bindRegistroEvents();
    else if (currentRoute === "google-auth") bindGoogleAuthEvents();
    else if (currentRoute === "verificar-correo") bindVerificarCorreoEvents();
    else if (currentRoute === "recuperar") bindRecuperarEvents();
    else if (currentRoute === "onboarding") bindOnboardingEvents();
    else if (currentRoute === "panel") bindPanelEvents();
    else if (currentRoute === "mi-negocio") bindMiNegocioEvents();
    else if (currentRoute === "diagnostico" || currentRoute === "estrategia" || currentRoute === "lineas") {
      const sub = state.ui.strategySubTab || "estrategia";
      if (sub === "diagnostico") bindDiagnosticoEvents();
      else if (sub === "competencia") bindCompetenciaEvents();
      else if (sub === "lineas") bindLineasEvents();
      else bindEstrategiaEvents();
    }
    else if (currentRoute === "calendario") bindCalendarioEvents();
    else if (currentRoute === "generador") bindGeneradorEvents();
    else if (currentRoute === "herramientas" || currentRoute === "activos" || currentRoute === "seguimiento") {
      const sub = state.ui.toolsSubTab === "seguimiento" ? "seguimiento" : "activos";
      if (sub === "seguimiento") bindSeguimientoEvents();
      else bindActivosEvents();
    }
    else if (currentRoute === "planes") bindPlanesEvents();
    else if (currentRoute === "admin") bindAdminEvents();
  }

  function bindBienvenidaEvents() {
    document.querySelectorAll("[data-w-scroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-w-scroll");
        const target = id ? document.getElementById(id) : null;
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    document.querySelectorAll("[data-inspo-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        welcomeInspoFilter = btn.getAttribute("data-inspo-cat") || "Todas";
        render();
      });
    });
    const gBtn = document.getElementById("btn-welcome-google");
    if (gBtn) {
      gBtn.addEventListener("click", () => {
        state.session.googleOrigin = "registro";
        saveState();
        navigate("google-auth");
      });
    }
  }

  async function completeGoogleLoginToken(resp, isRegisterFlow = false) {
    try {
      const payload = JSON.parse(atob(resp.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      let verifiedUser = null;
      if (isPhpBackendHost()) {
        const res = await fetch("api/auth.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "google", credential: resp.credential })
        });
        const data = await res.json();
        if (data && data.dbConnected) {
          if (!data.ok) {
            showToast(data.error || "No se pudo validar tu cuenta con Google");
            return;
          }
          verifiedUser = data.user || null;
        }
      }
      const cleanEmail = (verifiedUser ? verifiedUser.email : payload.email || "").trim().toLowerCase();
      const cleanName = (verifiedUser ? verifiedUser.name : (payload.name || payload.given_name || "")).trim() || cleanEmail.split("@")[0];
      const firstName = cleanName.split(/\s+/)[0];
      const requireEmailCode = state.adminData?.securityPolicy?.requireEmailCode !== false;
      const mustVerify = !isAdminEmail(cleanEmail) && (
        verifiedUser
          ? !!verifiedUser.needsVerification
          : (requireEmailCode && (isRegisterFlow || !state.session.emailVerified || state.session.email !== cleanEmail))
      );

      if (mustVerify) {
        startGoogleVerification(cleanName, cleanEmail, state.session.password || "");
        return;
      }

      if (state.session.email && state.session.email !== cleanEmail) {
        resetNewUserWorkspace(firstName, cleanEmail);
      }
      state.session.userName = firstName;
      state.session.email = cleanEmail;
      state.session.emailVerified = true;
      state.session.role = verifiedUser ? verifiedUser.role : (isAdminEmail(cleanEmail) ? "admin" : "user");
      state.session.loggedIn = true;
      saveState();
      const loaded = await hydrateAccountFromBackend(cleanEmail);
      showToast(verifiedUser?.alreadyExisted && isRegisterFlow
        ? `Ya tenías cuenta con ${cleanEmail}; abrimos tu negocio`
        : `Sesión iniciada con Google (${cleanEmail})`);
      if (state.session.role === "admin") {
        navigate("admin");
      } else {
        if (isRegisterFlow && !loaded && !verifiedUser?.alreadyExisted) {
          resetNewUserWorkspace(firstName, cleanEmail);
          saveState();
        }
        navigate("panel");
      }
    } catch {
      showToast("No se pudo iniciar sesión con Google");
    }
  }

  function mountGoogleButton(containerId, textMode = "signin_with", isRegisterFlow = false) {
    const wrap = document.getElementById(containerId);
    const gClientId = (state.adminData?.integrations?.googleClientId || DEFAULT_GOOGLE_CLIENT_ID || "").trim();
    if (!wrap || !gClientId) return;

    const initGis = () => {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        wrap.innerHTML = "";
        window.google.accounts.id.initialize({
          client_id: gClientId,
          callback: (resp) => completeGoogleLoginToken(resp, isRegisterFlow)
        });
        window.google.accounts.id.renderButton(wrap, {
          theme: "outline",
          size: "large",
          shape: "pill",
          width: Math.min(372, Math.max(260, wrap.clientWidth || 356)),
          text: textMode
        });
      }
    };

    if (!window.google) {
      let scriptEl = document.getElementById("google-gsi-sdk");
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.id = "google-gsi-sdk";
        scriptEl.src = "https://accounts.google.com/gsi/client";
        scriptEl.async = true;
        document.head.appendChild(scriptEl);
      }
      scriptEl.addEventListener("load", initGis, { once: true });
    } else {
      initGis();
    }
  }

  function bindLoginEvents() {
    mountGoogleButton("gis-login-wrap", "signin_with", false);

    const form = document.getElementById("login-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim().toLowerCase();
      const pass = document.getElementById("login-pass").value;
      if (!email) {
        showToast("Ingresa tu correo electrónico");
        return;
      }
      if (!pass || pass.length < 4) {
        showToast("Ingresa una contraseña válida (mínimo 4 caracteres)");
        return;
      }

      let serverAuthUser = null;
      if (isPhpBackendHost()) {
        try {
          const res = await fetch("api/auth.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "login", email, password: pass })
          });
          const data = await res.json();
          if (data && data.dbConnected) {
            if (data.needsVerification) {
              showToast(data.error || "Verifica tu correo para autorizar el ingreso");
              startGoogleVerification(data.name || email.split("@")[0], data.email || email, pass);
              return;
            }
            if (!data.ok) {
              showToast(data.error || "Correo o contraseña incorrectos");
              return;
            }
            serverAuthUser = data.user || null;
          }
        } catch {}
      }

      if (!serverAuthUser) {
        if (state.session.password && pass !== state.session.password) {
          showToast("Contraseña incorrecta. Usa ¿Olvidaste tu contraseña? si necesitas cambiarla.");
          return;
        }
      }

      const prevEmail = state.session.email;
      const targetRole = serverAuthUser ? serverAuthUser.role : (isAdminEmail(email) ? "admin" : "user");
      let nextUserName = state.session.userName;
      if (serverAuthUser && serverAuthUser.name) {
        nextUserName = serverAuthUser.name.split(/\s+/)[0];
      } else if (targetRole === "admin") {
        nextUserName = "María José";
      } else if (!nextUserName || nextUserName === "Camila" || nextUserName === "María José" || (prevEmail && prevEmail !== email)) {
        const guess = email.split("@")[0].replace(/[._-]+/g, " ");
        nextUserName = guess.charAt(0).toUpperCase() + guess.slice(1);
      }

      if (targetRole !== "admin" && prevEmail && prevEmail !== email) {
        resetNewUserWorkspace(nextUserName, email);
      }

      state.session.email = serverAuthUser ? serverAuthUser.email : email;
      state.session.role = targetRole;
      state.session.password = pass;
      state.session.userName = nextUserName;
      if (serverAuthUser && serverAuthUser.subscription) {
        state.subscription = serverAuthUser.subscription;
      }

      state.session.remember = document.getElementById("login-remember").checked;
      state.session.loggedIn = true;
      saveState();
      await hydrateAccountFromBackend(state.session.email);
      if (state.session.role === "admin") {
        showToast("Bienvenida al panel de administración");
        navigate("admin");
      } else {
        showToast(`Bienvenida, ${state.session.userName}`);
        navigate("panel");
      }
    });

    document.getElementById("link-forgot").addEventListener("click", (e) => {
      e.preventDefault();
      const currentMail = document.getElementById("login-email").value.trim();
      state.session.recoveryStep = 1;
      state.session.recoveryEmail = currentMail;
      saveState();
      navigate("recuperar");
    });
  }

  let verifyPollTimer = null;

  async function completeVerifiedSession(userObj, passFallback = "") {
    if (!userObj || !userObj.email) return;
    if (verifyPollTimer) { clearInterval(verifyPollTimer); verifyPollTimer = null; }
    const email = String(userObj.email).trim().toLowerCase();
    const rawName = String(userObj.name || email.split("@")[0]).trim();
    const firstName = rawName.split(/\s+/)[0] || "Emprendedora";
    const role = userObj.role || (isAdminEmail(email) ? "admin" : "user");
    const prevEmail = state.session.email;

    if (role !== "admin" && (!prevEmail || prevEmail !== email)) {
      resetNewUserWorkspace(firstName, email);
    }

    state.session.userName = firstName;
    state.session.email = email;
    if (passFallback) state.session.password = passFallback;
    state.session.emailVerified = true;
    state.session.role = role;
    state.session.pendingVerification = null;
    state.session.loggedIn = true;
    state.session.onboardingDone = true;
    if (userObj.subscription) state.subscription = userObj.subscription;
    saveState();

    const loaded = await hydrateAccountFromBackend(email);
    if (!loaded && role !== "admin" && !state.business?.profileCompleted) {
      resetNewUserWorkspace(firstName, email);
    }
    state.session.userName = firstName;
    state.session.email = email;
    if (passFallback) state.session.password = passFallback;
    state.session.emailVerified = true;
    state.session.pendingVerification = null;
    state.session.loggedIn = true;
    state.session.onboardingDone = true;
    if (userObj.subscription) state.subscription = userObj.subscription;
    saveState();

    if (role === "admin") {
      showToast("Correo verificado · Bienvenida administradora");
      navigate("admin");
    } else {
      showToast(`¡Correo verificado! Bienvenida, ${firstName}`);
      navigate("panel");
    }
  }

  function startGoogleVerification(name, mail, pass) {
    const cleanName = (name || "").trim() || mail.split("@")[0];
    state.session.pendingVerification = {
      email: mail,
      name: cleanName,
      pass: pass || state.session.password || "",
      pollNonce: "",
      sent: false,
      via: "Enviando..."
    };
    saveState();
    showToast(`Enviando enlace de verificación a ${mail}...`);
    sendVerificationEmail(mail, cleanName, "", "verify_link").then((res) => {
      if (state.session.pendingVerification) {
        state.session.pendingVerification.sent = res.sent;
        state.session.pendingVerification.via = res.via;
        state.session.pendingVerification.pollNonce = res.pollNonce || "";
        saveState();
        if (currentRoute === "verificar-correo") render();
      }
    });
    navigate("verificar-correo");
  }

  function bindGoogleAuthEvents() {
    const isReg = state.session.googleOrigin === "registro";
    mountGoogleButton("gis-btn-wrap", isReg ? "signup_with" : "signin_with", isReg);
  }

  function bindVerificarCorreoEvents() {
    const pv = state.session.pendingVerification;
    if (verifyPollTimer) { clearInterval(verifyPollTimer); verifyPollTimer = null; }

    const checkVerifiedNow = async () => {
      if (currentRoute !== "verificar-correo" || !pv || !pv.email || !pv.pollNonce || !isPhpBackendHost()) return;
      try {
        const res = await fetch("api/auth.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "poll_verified_login", email: pv.email, pollNonce: pv.pollNonce })
        });
        const data = await res.json();
        if (data && data.ok && data.verified && data.user) {
          await completeVerifiedSession(data.user, pv.pass || "");
        }
      } catch {}
    };

    if (isPhpBackendHost() && pv?.email && pv?.pollNonce) {
      verifyPollTimer = setInterval(() => {
        if (currentRoute !== "verificar-correo") {
          clearInterval(verifyPollTimer);
          verifyPollTimer = null;
          return;
        }
        checkVerifiedNow();
      }, 3500);
    }

    document.getElementById("btn-sim-verify-link")?.addEventListener("click", async () => {
      if (!pv) return;
      await completeVerifiedSession({
        name: pv.name,
        email: pv.email,
        role: isAdminEmail(pv.email) ? "admin" : "user",
        subscription: isAdminEmail(pv.email) ? "Premium" : "Gratis"
      }, pv.pass || "");
    });

    document.getElementById("btn-resend-ver")?.addEventListener("click", () => {
      if (!pv) return;
      pv.sent = false;
      pv.via = "Enviando...";
      saveState();
      render();
      sendVerificationEmail(pv.email, pv.name, "", "verify_link").then((res) => {
        pv.sent = res.sent;
        pv.via = res.via;
        if (res.pollNonce) pv.pollNonce = res.pollNonce;
        saveState();
        if (currentRoute === "verificar-correo") render();
      });
      showToast(`Nuevo enlace enviado a ${pv.email}`);
    });
  }

  function bindRecuperarEvents() {
    const step = state.session.recoveryStep || 1;
    if (step === 1) {
      document.getElementById("rec-step1-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const mail = document.getElementById("rec-email").value.trim().toLowerCase();
        if (!mail) return showToast("Ingresa un correo electrónico válido");
        const code = String(Math.floor(100000 + Math.random() * 900000));
        state.session.recoveryEmail = mail;
        state.session.recoveryCode = code;
        state.session.recoverySent = false;
        state.session.recoveryVia = "Vista previa local";
        if (isPhpBackendHost()) {
          const sentRes = await sendVerificationEmail(mail, mail.split("@")[0], code, "recovery");
          state.session.recoverySent = !!sentRes.sent;
          state.session.recoveryVia = sentRes.via || "Hostinger";
        }
        state.session.recoveryStep = 2;
        saveState();
        showToast(state.session.recoverySent ? `Código enviado a ${mail}` : `Código generado para ${mail}`);
        render();
      });
    } else if (step === 2) {
      document.getElementById("rec-step2-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const entered = document.getElementById("rec-code").value.trim();
        let dbOk = false;
        if (isPhpBackendHost() && state.session.recoveryEmail) {
          try {
            const res = await fetch("api/verify-code.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: state.session.recoveryEmail, code: entered })
            });
            if (res.ok) {
              const v = await res.json();
              if (v && v.dbConnected) {
                if (!v.verified) {
                  showToast(v.error || "El código ingresado no coincide");
                  return;
                }
                dbOk = true;
              }
            }
          } catch {}
        }
        if (!dbOk && entered !== state.session.recoveryCode) {
          showToast("El código ingresado no coincide");
          return;
        }
        state.session.recoveryVerifiedCode = entered;
        state.session.recoveryStep = 3;
        saveState();
        render();
      });
      document.getElementById("rec-back-1").addEventListener("click", () => {
        state.session.recoveryStep = 1;
        saveState();
        render();
      });
      document.getElementById("rec-resend").addEventListener("click", async () => {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        state.session.recoveryCode = code;
        if (isPhpBackendHost() && state.session.recoveryEmail) {
          const sentRes = await sendVerificationEmail(state.session.recoveryEmail, state.session.recoveryEmail.split("@")[0], code);
          state.session.recoverySent = !!sentRes.sent;
          state.session.recoveryVia = sentRes.via || "Hostinger";
        }
        saveState();
        showToast("Nuevo código generado");
        render();
      });
    } else {
      document.getElementById("rec-step3-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const p1 = document.getElementById("rec-new-pass").value;
        const p2 = document.getElementById("rec-confirm-pass").value;
        if (p1.length < 6) return showToast("La contraseña debe tener al menos 6 caracteres");
        if (p1 !== p2) return showToast("Las contraseñas no coinciden");
        if (isPhpBackendHost() && state.session.recoveryEmail) {
          try {
            const res = await fetch("api/auth.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "set_password",
                email: state.session.recoveryEmail,
                code: state.session.recoveryVerifiedCode || state.session.recoveryCode,
                password: p1
              })
            });
            const data = await res.json();
            if (data && data.dbConnected && !data.ok) {
              showToast(data.error || "No se pudo guardar la contraseña en la base de datos");
              return;
            }
          } catch {}
        }
        state.session.password = p1;
        if (state.session.recoveryEmail) state.session.email = state.session.recoveryEmail;
        state.session.recoveryStep = 1;
        state.session.recoveryVerifiedCode = "";
        saveState();
        showToast("Contraseña actualizada. Ya puedes iniciar sesión");
        navigate("login");
      });
    }
  }

  function bindRegistroEvents() {
    mountGoogleButton("gis-reg-wrap", "signup_with", true);

    const passInput = document.getElementById("reg-pass");
    const bar = document.getElementById("pass-bar");
    const hint = document.getElementById("pass-hint");

    function updatePassMeter() {
      const len = passInput.value.length;
      if (len === 0) {
        bar.style.width = "10%";
        bar.style.background = "#E8C9C3";
        hint.textContent = "Ingresa una contraseña de al menos 8 caracteres";
      } else if (len < 6) {
        bar.style.width = "33%";
        bar.style.background = "#E8C9C3";
        hint.textContent = "Seguridad baja · agrega más caracteres";
      } else if (len < 10) {
        bar.style.width = "66%";
        bar.style.background = "#C8B6DC";
        hint.textContent = "Seguridad media · usa 8 caracteres o más";
      } else {
        bar.style.width = "100%";
        bar.style.background = "#7D6689";
        hint.textContent = "Seguridad alta · lista para usar";
      }
    }
    passInput.addEventListener("input", updatePassMeter);
    updatePassMeter();

    document.getElementById("link-terms").addEventListener("click", (e) => {
      e.preventDefault();
      openModal("Términos de uso · PlanConect", `
        <p class="lead">PlanConect ayuda a negocios de belleza a organizar su estrategia y calendario de contenidos con apoyo de IA.</p>
        <p class="lead" style="margin-top:10px">Los textos e ideas generados pueden editarse libremente antes de publicarse. <a href="terminos.html" target="_blank" rel="noopener">Ver página completa de Términos</a>.</p>
        <div style="margin-top:16px"><button type="button" class="cta sm" id="terms-ok">Entendido</button></div>
      `, () => { document.getElementById("terms-ok").onclick = closeModal; });
    });

    document.getElementById("link-privacy").addEventListener("click", (e) => {
      e.preventDefault();
      openModal("Política de privacidad · PlanConect", `
        <p class="lead">Tus datos de negocio, calendario y métricas se utilizan únicamente para personalizar tu estrategia de contenido dentro de la plataforma. <a href="privacidad.html" target="_blank" rel="noopener">Ver Política completa</a>.</p>
        <div style="margin-top:16px"><button type="button" class="cta sm" id="priv-ok">Cerrar</button></div>
      `, () => { document.getElementById("priv-ok").onclick = closeModal; });
    });

    document.getElementById("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("reg-name").value.trim() || "Emprendedora";
      const email = document.getElementById("reg-email").value.trim().toLowerCase();
      const pass = document.getElementById("reg-pass").value;
      const terms = document.getElementById("reg-terms").checked;
      if (!terms) {
        showToast("Debes aceptar los términos de uso y la política de privacidad");
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) {
        showToast("Ingresa un correo electrónico válido");
        return;
      }
      if (pass.length < 6) {
        showToast("La contraseña debe tener al menos 6 caracteres");
        return;
      }
      if (isPhpBackendHost()) {
        try {
          const res = await fetch("api/auth.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "register", name, email, password: pass })
          });
          const data = await res.json();
          if (data && data.dbConnected && !data.ok) {
            showToast(data.error || "No se pudo registrar esta cuenta");
            return;
          }
        } catch {}
      }
      startGoogleVerification(name, email, pass);
    });
  }

  function bindOnboardingEvents() {
    const step = state.session.onboardingStep || 2;
    document.getElementById("ob-brand").addEventListener("click", () => navigate("login"));
    document.querySelectorAll("[data-ob-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = Number(btn.getAttribute("data-ob-step"));
        if (target === 1) {
          navigate("registro");
        } else {
          state.session.onboardingStep = target;
          saveState();
          render();
        }
      });
    });

    function updatePreviewCard() {
      const av = document.getElementById("ob-preview-av");
      const nameEl = document.getElementById("ob-preview-name");
      const subEl = document.getElementById("ob-preview-sub");
      const netsEl = document.getElementById("ob-preview-nets");
      const toneEl = document.getElementById("ob-preview-tone");
      if (av) av.innerHTML = renderLogoContent(state.business.name);
      if (nameEl) nameEl.textContent = state.business.name || "[Nombre del negocio]";
      if (subEl) subEl.textContent = `${state.business.type} · ${state.business.location || "Tu ciudad"}`;
      if (netsEl) netsEl.innerHTML = renderSocialIcons(state.business.networks, 20);
      if (toneEl) toneEl.textContent = state.business.tones.length ? state.business.tones.join(", ") : "Cercano";
    }

    if (step === 2) {
      const obLogoInput = document.getElementById("ob-logo-input");
      if (obLogoInput) {
        obLogoInput.addEventListener("change", (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          resizeLogoFile(file, (dataUrl) => {
            state.business.logoDataUrl = dataUrl;
            saveState();
            showToast("Logo cargado");
            render();
          });
        });
      }
      const obLogoClear = document.getElementById("ob-logo-clear");
      if (obLogoClear) {
        obLogoClear.addEventListener("click", () => {
          state.business.logoDataUrl = "";
          saveState();
          render();
        });
      }

      const nameInput = document.getElementById("ob-name");
      const locInput = document.getElementById("ob-location");
      const descInput = document.getElementById("ob-desc");
      const servInput = document.getElementById("ob-services");

      nameInput.addEventListener("input", () => {
        state.business.name = nameInput.value;
        updatePreviewCard();
      });
      locInput.addEventListener("input", () => {
        state.business.location = locInput.value;
        updatePreviewCard();
      });
      descInput.addEventListener("input", () => { state.business.description = descInput.value; });
      servInput.addEventListener("input", () => { state.business.services = servInput.value; });

      document.querySelectorAll('input[name="ob-type"]').forEach((r) => {
        r.addEventListener("change", () => {
          state.business.type = r.value;
          document.querySelectorAll('input[name="ob-type"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
          updatePreviewCard();
        });
      });

      document.querySelectorAll('input[name="ob-tier"]').forEach((r) => {
        r.addEventListener("change", () => {
          state.business.priceTier = r.value;
          document.querySelectorAll('input[name="ob-tier"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
        });
      });

      document.querySelectorAll(".ob-net").forEach((c) => {
        c.addEventListener("change", () => {
          state.business.networks = Array.from(document.querySelectorAll(".ob-net:checked")).map((x) => x.value);
          c.closest(".opt").classList.toggle("on", c.checked);
          updatePreviewCard();
        });
      });

      document.querySelectorAll(".ob-tone").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tone = btn.getAttribute("data-tone");
          if (state.business.tones.includes(tone)) {
            if (state.business.tones.length > 1) {
              state.business.tones = state.business.tones.filter((t) => t !== tone);
            }
          } else {
            state.business.tones.push(tone);
          }
          btn.classList.toggle("on", state.business.tones.includes(tone));
          updatePreviewCard();
        });
      });

      document.getElementById("ob-back").addEventListener("click", () => navigate("registro"));
      document.getElementById("ob-next").addEventListener("click", () => {
        if (!state.business.name.trim()) state.business.name = "Salón Brisa";
        if (!state.business.location.trim()) state.business.location = "Tu ciudad";
        state.session.onboardingStep = 3;
        saveState();
        render();
      });
    } else if (step === 3) {
      document.querySelectorAll('input[name="ob-aud"]').forEach((r) => {
        r.addEventListener("change", () => {
          state.business.audience = r.value;
          document.querySelectorAll('input[name="ob-aud"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
        });
      });
      document.querySelectorAll('input[name="ob-channel"]').forEach((r) => {
        r.addEventListener("change", () => {
          state.business.bookingChannel = r.value;
          document.querySelectorAll('input[name="ob-channel"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
        });
      });
      document.getElementById("ob-wa")?.addEventListener("input", (e) => {
        state.business.socialLinks = state.business.socialLinks || {};
        state.business.socialLinks.whatsapp = e.target.value;
      });
      document.getElementById("ob-need").addEventListener("input", (e) => { state.business.audienceNeed = e.target.value; });
      document.getElementById("ob-peak").addEventListener("input", (e) => { state.business.peakTime = e.target.value; });

      document.getElementById("ob-back").addEventListener("click", () => {
        state.session.onboardingStep = 2;
        saveState();
        render();
      });
      document.getElementById("ob-next").addEventListener("click", () => {
        const waRaw = (document.getElementById("ob-wa")?.value || state.business.socialLinks?.whatsapp || "").trim();
        if (waRaw.replace(/\D/g, "").length < 9) {
          showToast("Ingresa un número de WhatsApp válido para tus recordatorios");
          document.getElementById("ob-wa")?.focus();
          return;
        }
        state.business.socialLinks = state.business.socialLinks || {};
        state.business.socialLinks.whatsapp = waRaw;
        state.session.onboardingStep = 4;
        saveState();
        render();
      });
    } else {
      document.querySelectorAll('input[name="ob-goal"]').forEach((r) => {
        r.addEventListener("change", () => {
          state.business.monthlyGoal = r.value;
          document.querySelectorAll('input[name="ob-goal"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
        });
      });
      document.querySelectorAll(".ob-fmt").forEach((btn) => {
        btn.addEventListener("click", () => {
          const fmt = btn.getAttribute("data-fmt");
          if (state.business.preferredFormats.includes(fmt)) {
            if (state.business.preferredFormats.length > 1) {
              state.business.preferredFormats = state.business.preferredFormats.filter((f) => f !== fmt);
            }
          } else {
            state.business.preferredFormats.push(fmt);
          }
          btn.classList.toggle("on", state.business.preferredFormats.includes(fmt));
        });
      });
      document.getElementById("ob-freq").addEventListener("change", (e) => {
        state.business.postsPerWeek = Number(e.target.value);
      });
      document.getElementById("ob-back").addEventListener("click", () => {
        state.session.onboardingStep = 3;
        saveState();
        render();
      });
      document.getElementById("ob-finish").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const prevTxt = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Creando tu plan con IA...";
        applyNicheToWorkspace(false);
        state.session.onboardingDone = true;
        state.session.loggedIn = true;
        saveState();
        const aiApplied = await enrichBusinessWorkspaceWithAi({ overwriteDescription: false });
        btn.disabled = false;
        btn.textContent = prevTxt;
        showToast(aiApplied ? "✨ Plan y calendario creados con IA para tu negocio" : `¡Perfil y generadores adaptados a ${getActiveBusinessTypeLabel(state.business)}!`);
        navigate("panel");
      });
    }
  }

  function bindPanelEvents() {
    const plan = getActivePlan();
    const todayOrNext = getUpcomingPostForPlan(plan);

    const openTodayInGenerator = () => {
      if (todayOrNext) openPostInGenerator(todayOrNext);
      else navigate("generador");
    };

    const panelTodayBtn = document.getElementById("btn-panel-today");
    if (panelTodayBtn) panelTodayBtn.addEventListener("click", openTodayInGenerator);
    const stepTodayBtn = document.getElementById("btn-step-today");
    if (stepTodayBtn) stepTodayBtn.addEventListener("click", openTodayInGenerator);

    const alertsBtn = document.getElementById("btn-panel-alerts");
    if (alertsBtn) {
      alertsBtn.addEventListener("click", () => {
        openRemindersModal();
      });
    }
    const remIcsTop = document.getElementById("btn-rem-ics-top");
    if (remIcsTop) {
      remIcsTop.addEventListener("click", () => {
        downloadCalendarIcs(plan);
      });
    }

    const addOppBtn = document.getElementById("btn-add-opp");
    if (addOppBtn) {
      addOppBtn.addEventListener("click", () => {
        const opp = getWeeklyOpportunity(state.business);
        const usedDays = new Set(plan.posts.map((p) => p.day));
        let targetDay = (plan.todayDay || 3) + 1;
        while (usedDays.has(targetDay) && targetDay < plan.daysInMonth) targetDay++;
        const newPost = {
          id: `opp_${Date.now()}`,
          day: targetDay,
          weekday: getWeekdayName(plan, targetDay),
          title: opp.title,
          format: opp.format,
          network: state.business.networks[0] || "Instagram",
          line: opp.line,
          objective: opp.objective,
          status: "Programada",
          metricsRegistered: false,
          metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
          content: {
            idea: opp.desc,
            titulo: opp.headline,
            copy: `${opp.desc} Agenda tu cita con nosotros.`,
            cta: `Escríbenos por ${state.business.bookingChannel || "WhatsApp"} para reservar.`,
            guion: [
              `Gancho visual: "${opp.headline}"`,
              `Plano detalle mostrando el proceso en ${state.business.name}`,
              `Cierre con llamado directo a WhatsApp`
            ],
            hashtags: localHashtagPack(state.business)
          }
        };
        plan.posts = plan.posts.filter((p) => p.day !== targetDay);
        plan.posts.push(newPost);
        state.ui.selectedDay = targetDay;
        state.ui.activePostId = newPost.id;
        saveState();
        showToast(`Oportunidad agregada al ${targetDay} ${plan.shortMonth}`);
        navigate("calendario");
      });
    }

    document.querySelectorAll("[data-open-post]").forEach((row) => {
      row.addEventListener("click", () => {
        const postId = row.getAttribute("data-open-post");
        const post = plan.posts.find((p) => p.id === postId);
        if (post) openPostInGenerator(post);
      });
    });
  }

  function bindMiNegocioEvents() {
    const logoInput = document.getElementById("mn-logo-input");
    if (logoInput) {
      logoInput.addEventListener("change", () => {
        const file = logoInput.files && logoInput.files[0];
        if (!file) return;
        resizeLogoFile(file, (dataUrl) => {
          state.business.logoDataUrl = dataUrl;
          saveState();
          showToast("Logo actualizado");
          render();
        });
      });
    }
    const logoClear = document.getElementById("mn-logo-clear");
    if (logoClear) {
      logoClear.addEventListener("click", () => {
        state.business.logoDataUrl = "";
        saveState();
        showToast("Logo eliminado");
        render();
      });
    }
    const testWaBtn = document.getElementById("btn-test-wa");
    if (testWaBtn) {
      testWaBtn.addEventListener("click", () => {
        const rawWa = (document.getElementById("mn-wa")?.value || state.business.socialLinks?.whatsapp || "").replace(/\D/g, "");
        if (!rawWa) {
          showToast("Escribe primero tu número de WhatsApp");
          return;
        }
        window.open(`https://wa.me/${rawWa}`, "_blank", "noopener");
      });
    }

    document.querySelectorAll('input[name="mn-type"]').forEach((r) => {
      r.addEventListener("change", () => {
        document.querySelectorAll('input[name="mn-type"]').forEach((x) => x.closest(".opt").classList.toggle("on", x.checked));
        const customWrap = document.getElementById("mn-custom-type-wrap");
        if (customWrap) customWrap.style.display = r.value === "Otro emprendimiento" ? "" : "none";
      });
    });
    document.querySelectorAll(".mn-net").forEach((c) => {
      c.addEventListener("change", () => {
        c.closest(".opt").classList.toggle("on", c.checked);
      });
    });
    document.querySelectorAll(".mn-tone").forEach((btn) => {
      btn.addEventListener("click", () => btn.classList.toggle("on"));
    });

    const saveBusinessForm = async (forceAdapt = false) => {
      const nameVal = document.getElementById("mn-name").value.trim();
      const checkedType = document.querySelector('input[name="mn-type"]:checked');
      if (!nameVal) {
        showToast("Escribe el nombre de tu negocio");
        document.getElementById("mn-name").focus();
        return;
      }
      if (!checkedType) {
        showToast("Selecciona el tipo de negocio");
        return;
      }
      const wasCompleted = !!state.business.profileCompleted;
      const prevType = state.business.type;
      const prevCustomType = state.business.customType || "";
      const prevServices = state.business.services || "";
      const prevAudience = state.business.audience || "";

      state.business.name = nameVal;
      state.business.slug = slugifyBusiness(nameVal);
      state.business.type = checkedType.value;
      state.business.customType = checkedType.value === "Otro emprendimiento"
        ? (document.getElementById("mn-custom-type")?.value.trim() || "Emprendimiento")
        : "";
      state.business.description = document.getElementById("mn-desc").value.trim();
      state.business.services = document.getElementById("mn-services").value.trim();
      state.business.location = document.getElementById("mn-location").value.trim();
      const nets = Array.from(document.querySelectorAll(".mn-net:checked")).map((c) => c.value);
      const lim = getActivePlanLimits();
      if (state.session?.role !== "admin" && nets.length > (lim.networks || 1)) {
        promptPlanUpgrade(`Tu plan actual (${displayPlanName(state.subscription)}) permite hasta ${lim.networks || 1} red(es) social(es).`);
        return;
      }
      const waRaw = (document.getElementById("mn-wa")?.value || "").trim();
      if (waRaw.replace(/\D/g, "").length < 9) {
        showToast("Ingresa tu número de WhatsApp para recibir tus recordatorios automáticos");
        document.getElementById("mn-wa")?.focus();
        return;
      }
      const nextUserName = document.getElementById("mn-user").value.trim() || state.session.userName;
      const rawNextEmail = document.getElementById("mn-email").value.trim().toLowerCase();
      const prevEmail = String(state.session.email || "").trim().toLowerCase();
      const prevName = String(state.session.userName || "").trim();
      let finalEmail = prevEmail;

      if (rawNextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(rawNextEmail)) {
        showToast("Ingresa un correo electrónico válido");
        document.getElementById("mn-email")?.focus();
        return;
      }

      if (rawNextEmail && (rawNextEmail !== prevEmail || nextUserName !== prevName)) {
        if (isPhpBackendHost() && prevEmail) {
          let okAccountSync = false;
          try {
            const accRes = await fetch("api/auth.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "update_account",
                currentEmail: prevEmail,
                newEmail: rawNextEmail,
                newName: nextUserName,
                currentPassword: state.session.password || ""
              })
            });
            const accData = await accRes.json();
            if (accData && accData.ok) {
              okAccountSync = true;
              finalEmail = (accData.user?.email || rawNextEmail).toLowerCase();
            } else if (accData && accData.needsPassword) {
              showToast(accData.error || "Confirma tu contraseña actual para cambiar tu correo");
              openModal("Confirmar cambio de correo", `
                <p class="lead">Por seguridad, ingresa tu contraseña actual para cambiar tu correo a <b>${escapeHtml(rawNextEmail)}</b>.</p>
                <label class="f" style="margin-top:10px">Contraseña actual
                  <input type="password" id="acc-pass-confirm" placeholder="Tu contraseña actual">
                </label>
                <div class="foot" style="margin-top:14px">
                  <button type="button" class="cta ghost sm" id="acc-pass-cancel">Cancelar</button>
                  <button type="button" class="cta sm" id="acc-pass-ok">Confirmar correo</button>
                </div>
              `, () => {
                document.getElementById("acc-pass-cancel").onclick = closeModal;
                document.getElementById("acc-pass-ok").onclick = async () => {
                  const cp = document.getElementById("acc-pass-confirm").value;
                  if (!cp) return showToast("Escribe tu contraseña actual");
                  try {
                    const r2 = await fetch("api/auth.php", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "update_account",
                        currentEmail: prevEmail,
                        newEmail: rawNextEmail,
                        newName: nextUserName,
                        currentPassword: cp
                      })
                    });
                    const d2 = await r2.json();
                    if (d2 && d2.ok) {
                      state.session.password = cp;
                      state.session.email = rawNextEmail;
                      state.session.userName = nextUserName;
                      saveState();
                      closeModal();
                      showToast("Correo y datos de cuenta actualizados");
                      render();
                    } else {
                      showToast(d2?.error || "No se pudo actualizar el correo");
                    }
                  } catch {
                    showToast("Error de conexión al actualizar correo");
                  }
                };
              });
              return;
            } else {
              showToast(accData?.error || "No se pudo actualizar el correo");
              return;
            }
          } catch {}
          if (!okAccountSync && rawNextEmail !== prevEmail) return;
        } else {
          finalEmail = rawNextEmail;
        }
      }

      if (nets.length) state.business.networks = nets;
      const tones = Array.from(document.querySelectorAll(".mn-tone.on")).map((b) => b.getAttribute("data-tone"));
      if (tones.length) state.business.tones = tones;
      state.session.userName = nextUserName;
      state.session.email = finalEmail || rawNextEmail || state.session.email;
      state.business.audience = document.getElementById("mn-audience").value.trim();
      state.business.bookingChannel = document.getElementById("mn-channel").value.trim() || "WhatsApp";
      state.business.socialLinks = {
        instagram: "",
        tiktok: "",
        facebook: "",
        whatsapp: waRaw
      };
      state.business.profileCompleted = true;

      const changedNiche =
        state.business.type !== prevType ||
        state.business.customType !== prevCustomType;
      const changedDetails =
        changedNiche ||
        state.business.services !== prevServices ||
        state.business.audience !== prevAudience;
      const shouldRebuild = !wasCompleted || changedDetails || forceAdapt || !state.plans.length;

      const saveBtn = document.getElementById("btn-save-business");
      const adaptBtnEl = document.getElementById("btn-adapt-niche");
      if (saveBtn) { saveBtn.disabled = true; if (shouldRebuild) saveBtn.textContent = "Adaptando plan con IA..."; }
      if (adaptBtnEl) adaptBtnEl.disabled = true;

      if (shouldRebuild) {
        applyNicheToWorkspace(forceAdapt || !wasCompleted || changedNiche);
        saveState();
        const aiApplied = await enrichBusinessWorkspaceWithAi({ overwriteDescription: forceAdapt });
        showToast(aiApplied
          ? `✨ Plan y calendario adaptados con IA para ${getActiveBusinessTypeLabel(state.business)}`
          : `¡Listo! Panel y calendario actualizados para ${getActiveBusinessTypeLabel(state.business)}`);
      } else {
        regenerateDiagnosisFromBusiness();
        saveState();
        showToast("Cambios de tu negocio guardados");
      }

      if (!wasCompleted) {
        navigate("panel");
      } else {
        render();
      }
    };

    document.getElementById("btn-save-business").addEventListener("click", () => saveBusinessForm(false));
    const adaptBtn = document.getElementById("btn-adapt-niche");
    if (adaptBtn) adaptBtn.addEventListener("click", () => saveBusinessForm(true));

    document.getElementById("btn-mn-logout").addEventListener("click", () => {
      state.session.loggedIn = false;
      saveState();
      navigate("login");
    });

    document.getElementById("btn-mn-change-pass")?.addEventListener("click", () => {
      openModal("Cambiar contraseña", `
        <p class="lead">Actualiza la clave de acceso de <b>${escapeHtml(state.session.email || "")}</b>.</p>
        <div style="display:flex;flex-direction:column;gap:12px;margin-top:12px">
          <label class="f">Contraseña actual
            <input type="password" id="mn-cp-cur" placeholder="Tu contraseña actual">
          </label>
          <label class="f">Nueva contraseña (mínimo 6 caracteres)
            <input type="password" id="mn-cp-new" placeholder="Escribe tu nueva contraseña">
          </label>
          <label class="f">Confirmar nueva contraseña
            <input type="password" id="mn-cp-rep" placeholder="Repite la nueva contraseña">
          </label>
        </div>
        <div class="foot" style="margin-top:16px">
          <button type="button" class="cta ghost sm" id="mn-cp-cancel">Cancelar</button>
          <button type="button" class="cta sm" id="mn-cp-save">Actualizar contraseña</button>
        </div>
      `, () => {
        document.getElementById("mn-cp-cancel").onclick = closeModal;
        document.getElementById("mn-cp-save").onclick = async () => {
          const cur = document.getElementById("mn-cp-cur").value;
          const nw = document.getElementById("mn-cp-new").value;
          const rep = document.getElementById("mn-cp-rep").value;
          if (nw.length < 6) return showToast("La nueva contraseña debe tener al menos 6 caracteres");
          if (nw !== rep) return showToast("Las contraseñas nuevas no coinciden");
          if (isPhpBackendHost() && state.session?.email) {
            try {
              const res = await fetch("api/auth.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "change_password",
                  email: state.session.email,
                  currentPassword: cur,
                  newPassword: nw
                })
              });
              const data = await res.json();
              if (data && data.needsEmailCode) {
                closeModal();
                state.session.recoveryEmail = state.session.email;
                state.session.recoveryStep = 1;
                saveState();
                showToast(data.error || "Usa el código al correo para definir tu primera contraseña local");
                navigate("recuperar");
                return;
              }
              if (!data || !data.ok) {
                return showToast(data?.error || "No se pudo cambiar la contraseña");
              }
            } catch {
              return showToast("No se pudo conectar con el servidor");
            }
          } else {
            if (state.session.password && cur !== state.session.password) {
              return showToast("La contraseña actual no coincide");
            }
          }
          state.session.password = nw;
          saveState();
          closeModal();
          showToast("Contraseña actualizada correctamente 🔒");
        };
      });
    });

    document.getElementById("btn-mn-delete-account")?.addEventListener("click", () => {
      if (state.session?.role === "admin") {
        showToast("La cuenta administradora principal no puede eliminarse");
        return;
      }
      openModal("Eliminar cuenta · PlanConect", `
        <p class="lead">Puedes enviar una solicitud de eliminación al equipo o eliminar tu cuenta directamente si tienes contraseña local.</p>
        <div style="display:flex;flex-direction:column;gap:12px;margin-top:12px">
          <label class="f">Motivo (opcional)
            <input type="text" id="mn-del-reason" placeholder="Ej. Ya no usaré la plataforma o cambiaré de cuenta">
          </label>
          <label class="f">Contraseña actual (solo necesaria si eliminas de inmediato)
            <input type="password" id="mn-del-pass" placeholder="Tu contraseña actual">
          </label>
        </div>
        <div class="notice-box" style="margin-top:12px;font-size:12.5px">
          <b>Importante:</b> Eliminar la cuenta borra tu perfil, calendarios editoriales y programación guardada de forma permanente.
        </div>
        <div class="foot" style="margin-top:16px;flex-wrap:wrap;gap:8px">
          <button type="button" class="cta ghost sm" id="mn-del-cancel">Cancelar</button>
          <button type="button" class="cta ghost sm" id="mn-del-request">Solicitar eliminación</button>
          <button type="button" class="cta sm" id="mn-del-now" style="background:#B42318">Eliminar ahora</button>
        </div>
      `, () => {
        document.getElementById("mn-del-cancel").onclick = closeModal;
        document.getElementById("mn-del-request").onclick = async () => {
          const reason = (document.getElementById("mn-del-reason").value || "").trim();
          if (isPhpBackendHost() && state.session?.email) {
            try {
              const res = await fetch("api/auth.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "delete_self",
                  mode: "request",
                  email: state.session.email,
                  owner: state.session.userName || "Usuaria",
                  businessName: state.business?.name || "Emprendimiento",
                  reason
                })
              });
              const data = await res.json();
              if (!data || !data.ok) return showToast(data?.error || "No se pudo enviar la solicitud");
            } catch {
              return showToast("Error de conexión al enviar la solicitud");
            }
          }
          state.adminData.supportTickets = state.adminData.supportTickets || [];
          state.adminData.supportTickets.unshift({
            id: "DEL-" + Math.floor(210 + Math.random() * 789),
            businessName: state.business?.name || "Emprendimiento",
            owner: state.session?.userName || "Usuaria",
            category: "Eliminación de cuenta",
            subject: "Solicitud de eliminación: " + (state.session?.email || ""),
            message: reason || "Solicitud de eliminación enviada desde Mi perfil",
            date: formatDateEs(),
            status: "Abierto",
            reply: ""
          });
          saveState();
          closeModal();
          showToast("Solicitud de eliminación enviada a Administración");
        };

        document.getElementById("mn-del-now").onclick = async () => {
          const pass = document.getElementById("mn-del-pass").value;
          const reason = (document.getElementById("mn-del-reason").value || "").trim();
          if (isPhpBackendHost() && state.session?.email) {
            try {
              const res = await fetch("api/auth.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "delete_self",
                  mode: "immediate",
                  email: state.session.email,
                  password: pass,
                  reason
                })
              });
              const data = await res.json();
              if (!data || !data.ok) {
                return showToast(data?.error || "No se pudo eliminar la cuenta");
              }
            } catch {
              return showToast("Error de conexión al eliminar la cuenta");
            }
          }
          try { localStorage.removeItem(STORAGE_KEY); } catch {}
          state = defaultState();
          saveState();
          closeModal();
          showToast("Tu cuenta fue eliminada correctamente");
          navigate("bienvenida");
        };
      });
    });
  }

  function bindDiagnosticoEvents() {
    document.getElementById("btn-reanalyze").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const prevTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Analizando con IA...";
      regenerateDiagnosisFromBusiness();
      const aiApplied = await enrichBusinessWorkspaceWithAi({ overwriteDescription: false });
      saveState();
      showToast(aiApplied ? "✨ Diagnóstico y plan actualizados con IA" : "Diagnóstico actualizado según tu perfil de negocio");
      render();
    });

    document.querySelectorAll("[data-diag-edit]").forEach((el) => {
      el.addEventListener("click", () => {
        state.ui.editingDiagnosisKey = el.getAttribute("data-diag-edit");
        render();
        const inp = document.getElementById("diag-edit-input");
        if (inp) inp.focus();
      });
    });

    const saveBtn = document.getElementById("diag-save-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const [secKey, idxStr] = state.ui.editingDiagnosisKey.split(":");
        const val = document.getElementById("diag-edit-input").value.trim();
        if (val) {
          state.diagnosis[secKey][Number(idxStr)] = val;
        }
        state.ui.editingDiagnosisKey = null;
        saveState();
        showToast("Punto del diagnóstico actualizado");
        render();
      });
    }

    const cancelBtn = document.getElementById("diag-cancel-btn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        state.ui.editingDiagnosisKey = null;
        render();
      });
    }

    document.querySelectorAll("[data-diag-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const secKey = btn.getAttribute("data-diag-add");
        openModal("Agregar punto al diagnóstico", `
          <label class="f">Nuevo punto
            <input type="text" id="new-diag-point" placeholder="Escribe una observación clave">
          </label>
          <div class="foot" style="margin-top:14px">
            <button type="button" class="cta ghost sm" id="nd-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="nd-save">Agregar</button>
          </div>
        `, () => {
          document.getElementById("nd-cancel").onclick = closeModal;
          document.getElementById("nd-save").onclick = () => {
            const val = document.getElementById("new-diag-point").value.trim();
            if (val) {
              state.diagnosis[secKey].push(val);
              saveState();
              closeModal();
              showToast("Punto agregado al diagnóstico");
              render();
            }
          };
        });
      });
    });

  }

  function bindCompetenciaEvents() {
    document.querySelectorAll(".btn-comp-empty-run").forEach((el) => {
      el.addEventListener("click", () => document.getElementById("btn-analyze-comp-ai")?.click());
    });
    document.getElementById("btn-analyze-comp-ai")?.addEventListener("click", async () => {
      if (!hasCompetitorAnalysisAccess()) {
        promptPlanUpgrade("El análisis de competencia con IA está disponible desde el Plan Emprendedor ($10/mes).");
        return;
      }
      if (state.adminData?.aiControl?.killSwitch) {
        showToast("IA pausada temporalmente por administración (Kill Switch activo)");
        return;
      }
      const c1 = (document.getElementById("comp-1")?.value || "").trim();
      const c2 = (document.getElementById("comp-2")?.value || "").trim();
      const c3 = (document.getElementById("comp-3")?.value || "").trim();
      const net1 = document.getElementById("comp-net-1")?.value || "Instagram";
      const net2 = document.getElementById("comp-net-2")?.value || "Instagram";
      const net3 = document.getElementById("comp-net-3")?.value || "TikTok";
      const n1 = document.getElementById("comp-note-1")?.value || "Pocas publicaciones educativas";
      const n2 = document.getElementById("comp-note-2")?.value || "Solo promociones";
      const n3 = document.getElementById("comp-note-3")?.value || "No muestran detrás de cámaras";
      const s1 = (document.getElementById("comp-str-1")?.value || "").trim();
      const s2 = (document.getElementById("comp-str-2")?.value || "").trim();
      const s3 = (document.getElementById("comp-str-3")?.value || "").trim();

      state.diagnosis.competitors = [c1, c2, c3];
      state.diagnosis.competitorNetworks = [net1, net2, net3];
      state.diagnosis.competitorNotes = [n1, n2, n3];
      state.diagnosis.competitorStrengths = [s1, s2, s3];

      const compItems = [
        { handle: c1, network: net1, observation: n1, strength: s1 },
        { handle: c2, network: net2, observation: n2, strength: s2 },
        { handle: c3, network: net3, observation: n3, strength: s3 }
      ];
      const specificComps = compItems.filter((x) => x.handle || x.strength);

      if (!consumePlanQuota("competitor", 700)) {
        saveState();
        return;
      }

      const btn = document.getElementById("btn-analyze-comp-ai");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "⏳ Analizando tu mercado con IA...";
      }

      let result = null;
      let usedLiveAi = false;
      const mainAcc = state.adminData?.accounts?.find((a) => a.isMainDemo || a.businessName === state.business.name);

      if (isPhpBackendHost()) {
        try {
          const res = await fetch("api/ai.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "competitor_analysis",
              email: state.session.email || "",
              business: state.business,
              competitors: specificComps
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.killSwitch) {
              showToast("IA pausada por administración");
              if (btn) {
                btn.disabled = false;
                btn.textContent = "✨ Analizar mi mercado en 1 clic";
              }
              return;
            }
            const compPayload = data && (data.analysis || data.content);
            if (data && data.usedLiveAi && compPayload) {
              usedLiveAi = true;
              result = compPayload;
              const usedTok = Number(data.tokensUsed || 700);
              const u = ensureUsageState();
              u.tokens = (u.tokens || 0) + usedTok;
              if (mainAcc) {
                mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + usedTok;
              }
              if (state.adminData?.aiControl && typeof state.adminData.aiControl.apiSpendMonthUsd === "number") {
                state.adminData.aiControl.apiSpendMonthUsd = Number((state.adminData.aiControl.apiSpendMonthUsd + 0.002).toFixed(4));
              }
            } else if (data && data.reason) {
              logAiError("Análisis de competencia", data.reason);
            }
          } else {
            logAiError("Análisis de competencia", `HTTP ${res.status}`);
          }
        } catch (err) {
          logAiError("Análisis de competencia", err?.message || "Tiempo de espera agotado");
        }
      }

      if (!usedLiveAi || !result) {
        result = buildCompetitorFallbackResult(compItems);
        const u = ensureUsageState();
        u.tokens = (u.tokens || 0) + 300;
        if (mainAcc) {
          mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + 300;
        }
      }

      state.diagnosis.competitorSummary = String(result.summary || "");
      state.diagnosis.competitorInsights = Array.isArray(result.gaps) ? result.gaps.map(String).slice(0, 6) : [];
      state.diagnosis.competitorAdvantages = Array.isArray(result.advantages) ? result.advantages.map(String).slice(0, 5) : [];
      state.diagnosis.competitorPosts = Array.isArray(result.ideas) ? result.ideas.slice(0, 3) : [];

      saveState();
      showToast(usedLiveAi ? "Análisis competitivo generado con IA ✨" : "Análisis competitivo actualizado ✨");
      render();
    });

    document.querySelectorAll("[data-add-comp-post]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-add-comp-post"));
        const item = (state.diagnosis.competitorPosts || [])[idx];
        if (!item) return;
        const { targetDay } = addCustomIdeaToCalendar({
          ...item,
          line: "Competencia",
          objective: "Diferenciarse de la competencia"
        });
        showToast(`Idea agregada al día ${targetDay} del calendario`);
        navigate("calendario");
      });
    });
  }

  function bindEstrategiaEvents() {
    document.getElementById("btn-regen-strategy")?.addEventListener("click", () => {
      const b = state.business;
      state.strategy.objetivos = [
        b.monthlyGoal || "Conseguir nuevos clientes",
        `Aumentar las reservas por ${b.bookingChannel || "WhatsApp"}`,
        `Consolidar la confianza en ${b.location || "Tu ciudad"}`
      ];
      state.strategy.estrategias = [
        `Publicar resultados reales de ${b.type.toLowerCase()} cada semana`,
        `Invitar a reservar por ${b.bookingChannel || "WhatsApp"} en cada publicación`,
        "Alternar contenido educativo, historias del equipo y testimonios"
      ];
      saveState();
      showToast("Estrategia regenerada con los objetivos de tu negocio");
      render();
    });

    document.getElementById("btn-strat-gen-cal")?.addEventListener("click", () => {
      buildCalendarFromLines(getActivePlan());
      showToast("Calendario generado según tu estrategia");
      navigate("calendario");
    });

    document.querySelectorAll("[data-strat-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.strategySubTab = btn.getAttribute("data-strat-jump") || "estrategia";
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-strat-to-copilot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plan = getActivePlan();
        const post = getUpcomingPostForPlan(plan);
        if (post) openPostInGenerator(post);
        else navigate("generador");
      });
    });

    document.querySelectorAll("[data-bento-expand]").forEach((row) => {
      row.addEventListener("click", () => {
        const id = row.getAttribute("data-bento-expand");
        state.ui.expandedLineId = state.ui.expandedLineId === id ? null : id;
        render();
      });
    });

    const addBentoBtn = document.getElementById("btn-add-line-bento");
    if (addBentoBtn) addBentoBtn.addEventListener("click", openNewLineModal);
    bindLineCardActions();

    document.querySelectorAll("[data-use-trend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-use-trend"));
        const trends = getTrendAlertsForBusiness(state.business);
        const tr = trends[idx];
        if (!tr) return;
        const { targetDay } = addCustomIdeaToCalendar({
          title: tr.title,
          format: "Reel",
          network: state.business.networks[0] || "Instagram",
          line: "Tendencias",
          objective: "Atraer nuevas clientas",
          idea: `${tr.title} — ${tr.action}`,
          titulo: tr.title,
          copy: `Tendencia aplicada para ${state.business.name}. ${tr.action}`,
          cta: `Agenda tu cita por ${state.business.bookingChannel || "WhatsApp"}.`,
          guion: [
            `Gancho visual fuerte: "${tr.title}"`,
            `Plano detalle: ${tr.action}`,
            `Invitación directa a agendar cita por WhatsApp`
          ]
        });
        showToast(`Tendencia agregada al día ${targetDay}`);
        navigate("calendario");
      });
    });

    document.querySelectorAll(".strat-tone").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tone = btn.getAttribute("data-tone");
        if (state.business.tones.includes(tone)) {
          if (state.business.tones.length > 1) {
            state.business.tones = state.business.tones.filter((t) => t !== tone);
          }
        } else {
          state.business.tones.push(tone);
        }
        saveState();
        showToast(`Tono "${tone}" actualizado`);
        render();
      });
    });

    document.querySelectorAll("[data-strat-obj]").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-strat-obj"));
        openModal("Editar objetivo", `
          <label class="f">Objetivo de contenido
            <input type="text" id="edit-strat-input" value="${escapeHtml(state.strategy.objetivos[idx])}">
          </label>
          <div class="foot" style="margin-top:14px">
            <button type="button" class="cta ghost sm" id="es-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="es-save">Guardar</button>
          </div>
        `, () => {
          document.getElementById("es-cancel").onclick = closeModal;
          document.getElementById("es-save").onclick = () => {
            const v = document.getElementById("edit-strat-input").value.trim();
            if (v) state.strategy.objetivos[idx] = v;
            saveState();
            closeModal();
            render();
          };
        });
      });
    });

    document.querySelectorAll("[data-strat-act]").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-strat-act"));
        openModal("Editar estrategia", `
          <label class="f">Acción estratégica
            <input type="text" id="edit-strat-input" value="${escapeHtml(state.strategy.estrategias[idx])}">
          </label>
          <div class="foot" style="margin-top:14px">
            <button type="button" class="cta ghost sm" id="es-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="es-save">Guardar</button>
          </div>
        `, () => {
          document.getElementById("es-cancel").onclick = closeModal;
          document.getElementById("es-save").onclick = () => {
            const v = document.getElementById("edit-strat-input").value.trim();
            if (v) state.strategy.estrategias[idx] = v;
            saveState();
            closeModal();
            render();
          };
        });
      });
    });
  }

  function openNewLineModal() {
    openModal("Nueva línea temática", `
      <div style="display:flex;flex-direction:column;gap:12px">
        <label class="f">Nombre de la línea<input type="text" id="nl-title" placeholder="Ej. Preguntas frecuentes"></label>
        <label class="f">Pilar
          <select id="nl-pilar">
            <option value="Educativo">Educativo</option>
            <option value="Confianza">Confianza</option>
            <option value="Entretenimiento">Entretenimiento</option>
            <option value="Comercial">Comercial</option>
          </select>
        </label>
        <label class="f">Ejemplo de idea<input type="text" id="nl-example" placeholder="Ej. ¿Cada cuánto conviene hidratar el cabello?"></label>
        <label class="f">Frecuencia sugerida<input type="text" id="nl-freq" value="Cada 2 semanas"></label>
        <div class="foot" style="margin-top:8px">
          <button type="button" class="cta ghost sm" id="nl-cancel">Cancelar</button>
          <button type="button" class="cta sm" id="nl-save">Agregar línea</button>
        </div>
      </div>
    `, () => {
      document.getElementById("nl-cancel").onclick = closeModal;
      document.getElementById("nl-save").onclick = () => {
        const title = document.getElementById("nl-title").value.trim();
        if (!title) return showToast("Escribe un nombre para la línea");
        const pilar = document.getElementById("nl-pilar").value;
        const example = document.getElementById("nl-example").value.trim() || `Idea destacada sobre ${title}`;
        const frequency = document.getElementById("nl-freq").value.trim() || "Cada 2 semanas";
        state.thematicLines.push({
          id: "l" + Date.now(),
          title,
          active: true,
          pilar,
          formats: ["Reel", "Carrusel"],
          example,
          frequency,
          ideas: [example, `${title}: versión rápida en 15 segundos`, `${title}: errores frecuentes`]
        });
        saveState();
        closeModal();
        showToast(`Línea "${title}" agregada`);
        render();
      };
    });
  }

  function bindLineCardActions() {
    document.querySelectorAll("[data-toggle-line]").forEach((sw) => {
      sw.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = sw.getAttribute("data-toggle-line");
        const line = state.thematicLines.find((l) => l.id === id);
        if (line) {
          line.active = !line.active;
          saveState();
          showToast(`Línea "${line.title}" ${line.active ? "activada" : "desactivada"}`);
          render();
        }
      });
    });

    document.querySelectorAll("[data-edit-line]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const line = state.thematicLines.find((l) => l.id === btn.getAttribute("data-edit-line"));
        if (!line) return;
        openModal(`Editar · ${line.title}`, `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Nombre<input type="text" id="el-title" value="${escapeHtml(line.title)}"></label>
            <label class="f">Pilar
              <select id="el-pilar">
                ${["Educativo", "Confianza", "Entretenimiento", "Comercial"].map((p) => `<option value="${p}" ${line.pilar === p ? "selected" : ""}>${p}</option>`).join("")}
              </select>
            </label>
            <label class="f">Ejemplo de idea<input type="text" id="el-example" value="${escapeHtml(line.example)}"></label>
            <label class="f">Frecuencia sugerida<input type="text" id="el-freq" value="${escapeHtml(line.frequency)}"></label>
            <div>
              <span class="lbl">Formatos sugeridos</span>
              <div class="filters" style="margin-top:6px">
                ${["Reel", "Carrusel", "Historia", "Foto"].map((f) => `
                  <button type="button" class="f el-fmt ${line.formats.includes(f) ? "on" : ""}" data-fmt="${f}">${f}</button>
                `).join("")}
              </div>
            </div>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="el-delete">Eliminar</button>
              <div class="acts">
                <button type="button" class="cta ghost sm" id="el-cancel">Cancelar</button>
                <button type="button" class="cta sm" id="el-save">Guardar</button>
              </div>
            </div>
          </div>
        `, () => {
          document.querySelectorAll(".el-fmt").forEach((b) => b.onclick = () => b.classList.toggle("on"));
          document.getElementById("el-cancel").onclick = closeModal;
          document.getElementById("el-delete").onclick = () => {
            if (state.thematicLines.length <= 1) return showToast("Mantén al menos una línea temática");
            state.thematicLines = state.thematicLines.filter((x) => x.id !== line.id);
            saveState();
            closeModal();
            showToast("Línea eliminada");
            render();
          };
          document.getElementById("el-save").onclick = () => {
            line.title = document.getElementById("el-title").value.trim() || line.title;
            line.pilar = document.getElementById("el-pilar").value;
            line.example = document.getElementById("el-example").value.trim() || line.example;
            line.frequency = document.getElementById("el-freq").value.trim() || line.frequency;
            const fmts = Array.from(document.querySelectorAll(".el-fmt.on")).map((b) => b.getAttribute("data-fmt"));
            if (fmts.length) line.formats = fmts;
            saveState();
            closeModal();
            showToast("Línea temática guardada");
            render();
          };
        });
      });
    });

    document.querySelectorAll("[data-ideas-line]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const line = state.thematicLines.find((l) => l.id === btn.getAttribute("data-ideas-line"));
        if (!line) return;
        const ideas = line.ideas && line.ideas.length ? line.ideas : [line.example];
        openModal(`Ideas para "${line.title}"`, `
          <p class="lead">Elige una idea para abrirla directamente en el generador de contenido:</p>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            ${ideas.map((idea, idx) => `
              <div class="card" style="padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px">
                <span style="font-size:14px">${escapeHtml(idea)}</span>
                <button type="button" class="cta sm" data-use-idea="${idx}">Usar</button>
              </div>
            `).join("")}
          </div>
        `, () => {
          document.querySelectorAll("[data-use-idea]").forEach((u) => {
            u.onclick = () => {
              const ideaText = ideas[Number(u.getAttribute("data-use-idea"))];
              const plan = getActivePlan();
              const fmt = line.formats[0] || "Reel";
              const target = plan.posts.find((p) => p.line === line.title) || plan.posts[0];
              if (target) {
                target.title = ideaText.length > 44 ? ideaText.slice(0, 41) + "..." : ideaText;
                target.line = line.title;
                target.format = fmt;
                target.content.idea = ideaText;
                target.content.titulo = ideaText;
                state.ui.activePostId = target.id;
                state.ui.selectedDay = target.day;
                generatorPinnedInSession = true;
              }
              saveState();
              closeModal();
              showToast("Idea cargada en el generador");
              navigate("generador");
            };
          });
        });
      });
    });
  }

  function bindLineasEvents() {
    bindLineCardActions();

    document.getElementById("btn-lines-gen-cal").addEventListener("click", () => {
      buildCalendarFromLines(getActivePlan());
      showToast("Calendario editorial actualizado con tus líneas activas");
      navigate("calendario");
    });

    document.getElementById("btn-add-line").addEventListener("click", openNewLineModal);

    document.querySelectorAll(".line-fmt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fmt = btn.getAttribute("data-fmt");
        if (state.business.preferredFormats.includes(fmt)) {
          if (state.business.preferredFormats.length > 1) {
            state.business.preferredFormats = state.business.preferredFormats.filter((x) => x !== fmt);
          }
        } else {
          state.business.preferredFormats.push(fmt);
        }
        saveState();
        render();
      });
    });

    document.querySelectorAll(".line-tone").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tone = btn.getAttribute("data-tone");
        if (state.business.tones.includes(tone)) {
          if (state.business.tones.length > 1) {
            state.business.tones = state.business.tones.filter((x) => x !== tone);
          }
        } else {
          state.business.tones.push(tone);
        }
        saveState();
        render();
      });
    });

    document.getElementById("select-posts-per-week").addEventListener("change", (e) => {
      state.business.postsPerWeek = Number(e.target.value);
      saveState();
      showToast(`Frecuencia actualizada a ${state.business.postsPerWeek} publicaciones por semana`);
    });
  }

  function bindCalendarioEvents() {
    const plan = getActivePlan();

    const toggleMonthBtn = document.getElementById("btn-cal-toggle-month");
    if (toggleMonthBtn) {
      toggleMonthBtn.addEventListener("click", () => {
        state.ui.showHeatmapView = false;
        state.ui.showFullMonthCal = !state.ui.showFullMonthCal;
        saveState();
        render();
      });
    }

    const toggleHmBtn = document.getElementById("btn-cal-toggle-heatmap");
    if (toggleHmBtn) {
      toggleHmBtn.addEventListener("click", () => {
        state.ui.showHeatmapView = !state.ui.showHeatmapView;
        saveState();
        render();
      });
    }

    document.querySelectorAll("[data-cal-cycle-wf]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-cal-cycle-wf"));
        if (!post) return;
        const states = ["Idea", "En preparación", "Programada", "Publicada"];
        const cur = getPostWorkflowStatus(post).label;
        post.status = states[(states.indexOf(cur) + 1) % states.length];
        saveState();
        showToast(`Estado: ${post.status}`);
        render();
      });
    });

    document.querySelectorAll("[data-open-post-cal]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-open-post-cal"));
        if (post) openPostInGenerator(post);
      });
    });

    document.querySelectorAll("[data-cal-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.calendarFilter = btn.getAttribute("data-cal-filter");
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-cal-day]").forEach((cell) => {
      cell.addEventListener("click", () => {
        state.ui.selectedDay = Number(cell.getAttribute("data-cal-day"));
        saveState();
        render();
      });

      cell.addEventListener("dragstart", (e) => {
        const postId = cell.getAttribute("data-cal-post-id");
        if (!postId) return;
        e.dataTransfer.setData("text/plain", postId);
        e.dataTransfer.effectAllowed = "move";
      });

      cell.addEventListener("dragover", (e) => {
        e.preventDefault();
        cell.classList.add("drag-over");
      });

      cell.addEventListener("dragleave", () => {
        cell.classList.remove("drag-over");
      });

      cell.addEventListener("drop", (e) => {
        e.preventDefault();
        cell.classList.remove("drag-over");
        const draggedId = e.dataTransfer.getData("text/plain");
        const targetDay = Number(cell.getAttribute("data-cal-day"));
        if (!draggedId || !targetDay) return;
        const draggedPost = plan.posts.find((p) => p.id === draggedId);
        if (!draggedPost || draggedPost.day === targetDay) return;
        const existingTarget = plan.posts.find((p) => p.day === targetDay);
        const oldDay = draggedPost.day;
        draggedPost.day = targetDay;
        draggedPost.weekday = getWeekdayName(plan, targetDay);
        if (existingTarget) {
          existingTarget.day = oldDay;
          existingTarget.weekday = getWeekdayName(plan, oldDay);
        }
        state.ui.selectedDay = targetDay;
        saveState();
        const streak = detectSalesStreak(plan);
        showToast(streak ? "Alerta: 3 ventas seguidas detectadas en el calendario" : `Publicación movida al día ${targetDay}`);
        render();
      });
    });

    const fixStreakBtn = document.getElementById("btn-cal-fix-streak");
    if (fixStreakBtn) {
      fixStreakBtn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.id === fixStreakBtn.getAttribute("data-fix-post"));
        if (post) {
          post.line = "Cuidado en casa";
          post.objective = "Educar a la audiencia";
          post.format = "Carrusel";
          post.title = "3 cuidados clave después de tu cita";
          saveState();
          showToast("Contenido equilibrado a Educativo");
          render();
        }
      });
    }

    document.getElementById("btn-cal-ics-month")?.addEventListener("click", () => {
      downloadCalendarIcs(plan);
    });

    document.getElementById("btn-cal-regen")?.addEventListener("click", async () => {
      if (!consumePlanQuota("calendar", 900)) return;
      const btn = document.getElementById("btn-cal-regen");
      const prevTxt = btn ? btn.textContent : "Regenerar";
      const avoidTitles = (plan.posts || []).map((p) => p.title).filter(Boolean);
      if (btn) { btn.disabled = true; btn.textContent = "Generando ideas nuevas..."; }

      let aiUsed = false;
      if (isPhpBackendHost() && !state.adminData?.aiControl?.killSwitch && plan.posts?.length) {
        try {
          const monthNum = getMonthNumberFromLabel(plan.monthLabel);
          const ecSeason = getEcuadorSeasonalForMonth(monthNum, state.business)[0];
          const res = await fetch("api/ai.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "calendar_refresh",
              email: state.session?.email || "",
              count: Math.min(12, Math.max(6, plan.posts.length)),
              monthNum,
              seasonHint: ecSeason?.name || "",
              avoidTitles,
              business: state.business
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.usedLiveAi && Array.isArray(data.content?.posts) && data.content.posts.length >= 4) {
              const aiPosts = data.content.posts;
              const fmts = ["Reel", "Carrusel", "Historia", "Foto"];
              const ordered = plan.posts.slice().sort((a, b) => a.day - b.day);
              let k = 0;
              ordered.forEach((p, idx) => {
                if (p.status === "Publicada") return;
                const src = aiPosts[k % aiPosts.length];
                k++;
                const t = String(src.title || src.titulo || p.title);
                p.title = t.length > 44 ? t.slice(0, 41) + "..." : t;
                p.format = fmts[idx % fmts.length];
                if (src.network && ["Instagram", "TikTok", "Facebook"].includes(src.network)) p.network = src.network;
                p.line = String(src.line || "Tendencia 2026");
                p.trendTag = String(src.trendTag || "Tendencia IA 2026");
                p.seasonTag = /ecuador|navidad|carnaval|madre|padre|fiesta/i.test(p.trendTag + " " + p.line) ? p.trendTag : "";
                p.content = {
                  idea: String(src.idea || t),
                  titulo: String(src.titulo || t),
                  copy: String(src.copy || p.content?.copy || ""),
                  cta: String(src.cta || p.content?.cta || ""),
                  guion: Array.isArray(src.guion) && src.guion.length ? src.guion.map(String) : (p.content?.guion || []),
                  hashtags: String(src.hashtags || localHashtagPack(state.business))
                };
              });
              const u = ensureUsageState();
              u.tokens = (u.tokens || 0) + Number(data.tokensUsed || 900);
              aiUsed = true;
            }
          }
        } catch {}
      }

      if (!aiUsed) {
        buildCalendarFromLines(plan, { fresh: true, avoidTitles });
        const u = ensureUsageState();
        u.tokens = (u.tokens || 0) + 350;
        saveState();
      } else {
        saveState();
      }
      if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
      showToast(aiUsed ? "✨ Nuevas ideas en tendencia generadas con IA" : "✨ Nuevas ideas y tendencias aplicadas");
      render();
    });

    document.getElementById("btn-cal-export")?.addEventListener("click", () => {
      openModal(`Exportar · ${plan.name}`, `
        <p class="lead">Descarga tu calendario editorial o compártelo con tu equipo.</p>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">
          <button type="button" class="cta" id="exp-csv">Descargar Excel (.xlsx)</button>
          <button type="button" class="cta ghost" id="exp-pdf">Exportar / Imprimir PDF</button>
          <button type="button" class="cta ghost" id="exp-copy">Copiar resumen en texto</button>
        </div>
      `, () => {
        document.getElementById("exp-csv").onclick = () => { downloadPlanCSV(plan); closeModal(); };
        document.getElementById("exp-pdf").onclick = () => { closeModal(); exportPlanPDF(plan); };
        document.getElementById("exp-copy").onclick = () => {
          const text = plan.posts.slice().sort((a, b) => a.day - b.day)
            .map((p) => `${p.day} ${plan.shortMonth} · [${p.format}] ${p.title} (${p.network}) - ${p.status}`)
            .join("\n");
          copyToClipboard(text, "Resumen del calendario");
          closeModal();
        };
      });
    });

    const toggleBtn = document.getElementById("btn-cal-toggle-status");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.day === state.ui.selectedDay);
        if (post) {
          const states = ["Idea", "En preparación", "Programada", "Publicada"];
          const cur = getPostWorkflowStatus(post).label;
          post.status = states[(states.indexOf(cur) + 1) % states.length];
          saveState();
          showToast(`Publicación marcada como ${post.status}`);
          render();
        }
      });
    }

    const openGenBtn = document.getElementById("btn-cal-open-gen");
    if (openGenBtn) {
      openGenBtn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.day === state.ui.selectedDay);
        if (post) openPostInGenerator(post);
      });
    }

    document.querySelectorAll("[data-cal-ics]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-cal-ics"));
        if (post) downloadCalendarIcs(plan, post);
      });
    });
    document.querySelectorAll("[data-cal-wa]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-cal-wa"));
        if (post) openWhatsAppReminder(post, state.business);
      });
    });

    document.querySelectorAll("[data-hm-net]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.heatmapNet = btn.getAttribute("data-hm-net") || "Instagram";
        const hm = getHeatmapProfile(state.ui.heatmapNet);
        state.ui.selectedPeakSlot = `${hm.best.day}|${hm.best.hour}`;
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-hm-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.selectedPeakSlot = btn.getAttribute("data-hm-slot");
        saveState();
        render();
      });
    });

    document.getElementById("btn-hm-apply-time")?.addEventListener("click", (e) => {
      const selDayVal = Number(document.getElementById("hm-target-day")?.value || state.ui.selectedDay);
      const post = plan.posts.find((p) => p.day === selDayVal) || plan.posts.find((p) => p.day === state.ui.selectedDay);
      if (!post) return;
      const hr = e.currentTarget.getAttribute("data-hm-hour") || "19:00";
      const net = e.currentTarget.getAttribute("data-hm-net") || post.network;
      post.scheduledTime = hr;
      post.network = net;
      state.ui.selectedDay = post.day;
      state.ui.showHeatmapView = false;
      saveState();
      showToast(`Horario ${hr} (${net}) aplicado al día ${post.day}`);
      render();
    });

    const editPostBtn = document.getElementById("btn-cal-edit-post");
    if (editPostBtn) {
      editPostBtn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.day === state.ui.selectedDay);
        if (!post) return;
        openModal(`Editar día ${post.day}`, `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Título corto en calendario<input type="text" id="cp-title" value="${escapeHtml(post.title)}"></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="f">Formato
                <select id="cp-format">
                  ${["Reel", "Carrusel", "Historia", "Foto"].map((f) => `<option value="${f}" ${post.format === f ? "selected" : ""}>${f}</option>`).join("")}
                </select>
              </label>
              <label class="f">Hora programada
                <input type="time" id="cp-time" value="${escapeHtml(post.scheduledTime || "19:00")}">
              </label>
            </div>
            <div>
              <span class="lbl">Red social</span>
              <div class="filters" style="margin-top:6px" id="cp-net-group">
                ${["Instagram", "TikTok", "Facebook", "WhatsApp Business"].map((n) => `
                  <button type="button" class="social-chip cp-net-opt ${post.network === n ? "on" : ""}" data-net="${n}" title="${n}">${renderSocialIcon(n, 22)}</button>
                `).join("")}
              </div>
            </div>
            <label class="f">Línea temática
              <select id="cp-line">
                ${state.thematicLines.map((l) => `<option value="${escapeHtml(l.title)}" ${post.line === l.title ? "selected" : ""}>${escapeHtml(l.title)}</option>`).join("")}
              </select>
            </label>
            <div class="sched-upload-row">
              <label class="cta ghost sm" style="cursor:pointer">
                📤 Subir imagen para el post
                <input type="file" id="cp-upload-img" accept="image/*" style="display:none">
              </label>
              <span class="hint" id="cp-img-status">${post.customImage ? "✓ Imagen personalizada cargada" : "Usando portada automática"}</span>
            </div>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="cp-delete">Quitar del día</button>
              <div class="acts">
                <button type="button" class="cta ghost sm" id="cp-cancel">Cancelar</button>
                <button type="button" class="cta sm" id="cp-save">Guardar</button>
              </div>
            </div>
          </div>
        `, () => {
          let chosenNet = post.network;
          let uploadedDataUrl = post.customImage || "";
          document.querySelectorAll(".cp-net-opt").forEach((b) => {
            b.onclick = () => {
              chosenNet = b.getAttribute("data-net");
              document.querySelectorAll(".cp-net-opt").forEach((x) => x.classList.toggle("on", x === b));
            };
          });
          document.getElementById("cp-upload-img")?.addEventListener("change", (ev) => {
            const file = ev.target.files?.[0];
            resizeUploadImage(file, 900, (dataUrl) => {
              uploadedDataUrl = dataUrl;
              const st = document.getElementById("cp-img-status");
              if (st) st.textContent = "✓ Imagen lista para guardar";
            });
          });
          document.getElementById("cp-cancel").onclick = closeModal;
          document.getElementById("cp-delete").onclick = () => {
            plan.posts = plan.posts.filter((x) => x.id !== post.id);
            saveState();
            closeModal();
            showToast("Publicación eliminada del calendario");
            render();
          };
          document.getElementById("cp-save").onclick = () => {
            post.title = document.getElementById("cp-title").value.trim() || post.title;
            post.format = document.getElementById("cp-format").value;
            post.scheduledTime = document.getElementById("cp-time").value || "19:00";
            post.network = chosenNet;
            post.line = document.getElementById("cp-line").value;
            if (uploadedDataUrl) post.customImage = uploadedDataUrl;
            saveState();
            closeModal();
            showToast("Publicación actualizada");
            render();
          };
        });
      });
    }

    const addPostBtn = document.getElementById("btn-cal-add-post");
    if (addPostBtn) {
      addPostBtn.addEventListener("click", () => {
        const day = state.ui.selectedDay;
        const hm = getHeatmapProfile(state.ui.heatmapNet || "Instagram");
        openModal(`Programar publicación · ${day} ${plan.shortMonth}`, `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Tema o título<input type="text" id="np-title" placeholder="Ej. Recomendación de tratamiento"></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="f">Formato
                <select id="np-format">
                  <option value="Reel">Reel</option>
                  <option value="Carrusel">Carrusel</option>
                  <option value="Historia">Historia</option>
                  <option value="Foto">Foto</option>
                </select>
              </label>
              <label class="f">Hora óptima
                <input type="time" id="np-time" value="${escapeHtml(hm.best.hour || "19:00")}">
              </label>
            </div>
            <div>
              <span class="lbl">Red social</span>
              <div class="filters" style="margin-top:6px">
                ${["Instagram", "TikTok", "Facebook", "WhatsApp Business"].map((n, idx) => `
                  <button type="button" class="social-chip np-net-opt ${idx === 0 ? "on" : ""}" data-net="${n}" title="${n}">${renderSocialIcon(n, 22)}</button>
                `).join("")}
              </div>
            </div>
            <label class="f">Línea temática
              <select id="np-line">
                ${state.thematicLines.map((l) => `<option value="${escapeHtml(l.title)}">${escapeHtml(l.title)}</option>`).join("")}
              </select>
            </label>
            <div class="sched-upload-row">
              <label class="cta ghost sm" style="cursor:pointer">
                📤 Subir imagen
                <input type="file" id="np-upload-img" accept="image/*" style="display:none">
              </label>
              <span class="hint" id="np-img-status">Opcional: sube foto para tu post</span>
            </div>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="np-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="np-save">Programar</button>
            </div>
          </div>
        `, () => {
          let chosenNet = "Instagram";
          let uploadedNewImg = "";
          document.querySelectorAll(".np-net-opt").forEach((b) => {
            b.onclick = () => {
              chosenNet = b.getAttribute("data-net");
              document.querySelectorAll(".np-net-opt").forEach((x) => x.classList.toggle("on", x === b));
            };
          });
          document.getElementById("np-upload-img")?.addEventListener("change", (ev) => {
            const file = ev.target.files?.[0];
            resizeUploadImage(file, 900, (dataUrl) => {
              uploadedNewImg = dataUrl;
              const st = document.getElementById("np-img-status");
              if (st) st.textContent = "✓ Imagen adjunta lista";
            });
          });
          document.getElementById("np-cancel").onclick = closeModal;
          document.getElementById("np-save").onclick = () => {
            const title = document.getElementById("np-title").value.trim() || "Nueva publicación";
            const format = document.getElementById("np-format").value;
            const scheduledTime = document.getElementById("np-time").value || "19:00";
            const network = chosenNet;
            const line = document.getElementById("np-line").value;
            const newPost = {
              id: "p_" + Date.now(),
              day,
              weekday: getWeekdayName(plan, day),
              scheduledTime,
              customImage: uploadedNewImg || undefined,
              title,
              format,
              network,
              line,
              objective: "Generar confianza",
              status: "Programada",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: title,
                titulo: title,
                copy: `En ${state.business.name} te compartimos ${title.toLowerCase()}. Visítanos en ${state.business.location}.`,
                cta: `Escríbenos por ${state.business.bookingChannel || "WhatsApp"} y reserva tu cita.`,
                guion: [
                  `Escena 1 (0–3 s): Gancho visual sobre "${title}"`,
                  `Escena 2 (3–10 s): Demostración práctica en el salón`,
                  `Escena 3 (10–15 s): Llamado a reservar`
                ],
                hashtags: `#${state.business.name.replace(/\s+/g, "")} #TuCiudad #${line.replace(/\s+/g, "")}`
              }
            };
            plan.posts.push(newPost);
            state.ui.activePostId = newPost.id;
            saveState();
            closeModal();
            showToast(`Publicación programada para las ${scheduledTime}`);
            render();
          };
        });
      });
    }
  }

  function generateVariation(post, field) {
    const biz = state.business.name || "Mi Estudio";
    const loc = state.business.location || "tu zona";
    const ch = getCtaChannelLabel(post, state.business);
    const np = getNicheProfile(state.business.type, state.business);
    const cleanLoc = loc.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "") || "Emprendimiento";
    const cleanBiz = biz.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "") || "PlanConect";
    const variations = {
      idea: [
        `Resultado real de ${np.label.toLowerCase()} en ${biz}, en 15 segundos.`,
        `Antes, proceso y acabado real de "${post.title}" en ${loc}.`,
        `Consejo práctico de ${post.line.toLowerCase()} especializado en ${np.label.toLowerCase()}.`
      ],
      titulo: [
        ...np.hooks,
        `${post.title} · ${np.label} en ${loc}`
      ],
      copy: [
        `En ${biz} (${np.label}) cuidamos cada detalle para lograr resultados reales. Reserva tu cita por ${ch}.`,
        `¿Buscas asesoría en ${np.label.toLowerCase()} en ${loc}? Mira cómo trabajamos este servicio y escríbenos por ${ch}.`,
        `Guarda esta guía rápida de ${np.label.toLowerCase()} y separa tu horario por ${ch}.`
      ],
      cta: [
        `Escríbenos por ${ch} y reserva tu cita de ${np.label.toLowerCase()}.`,
        `Envíanos un mensaje por ${ch} y consulta horarios disponibles esta semana.`,
        `Guarda este post y agenda tu valoración en ${loc}.`
      ],
      hashtags: [
        `${np.hashtags.slice(0, 3).join(" ")} #${cleanLoc}`,
        `#${cleanBiz} ${np.hashtags[0]} #${post.format} #CitasDisponibles`,
        `${np.hashtags[1] || np.hashtags[0]} ${np.hashtags[2] || ""} #Belleza${cleanLoc}`
      ]
    };

    if (field === "guion") {
      const altScripts = [
        ...np.scripts,
        [
          `Escena 1 (0–3 s): Gancho visual sobre "${post.title}" (${np.label})`,
          `Escena 2 (3–10 s): Paso a paso real en ${biz} con detalle del acabado`,
          `Escena 3 (10–15 s): Resultado final e invitación a reservar por ${ch}`
        ]
      ];
      const currentStr = (post.content.guion || []).join("|");
      const next = altScripts.find((arr) => arr.join("|") !== currentStr) || altScripts[0];
      post.content.guion = next;
      return;
    }

    const pool = variations[field] || [];
    const current = post.content[field];
    const nextIdx = (pool.indexOf(current) + 1) % pool.length;
    post.content[field] = pool[nextIdx] || current;
  }

  function bindGeneradorEvents() {
    const plan = getActivePlan();
    const post = plan.posts.find((p) => p.id === state.ui.activePostId) || getUpcomingPostForPlan(plan);
    if (!post) return;

    const sel = document.getElementById("gen-post-select");
    if (sel) {
      sel.addEventListener("change", () => {
        state.ui.activePostId = sel.value;
        generatorPinnedInSession = true;
        state.ui.editingField = null;
        saveState();
        render();
      });
    }

    const copAdvBtn = document.getElementById("btn-cop-toggle-adv");
    if (copAdvBtn) {
      copAdvBtn.addEventListener("click", () => {
        state.ui.copilotAdvancedOpen = !state.ui.copilotAdvancedOpen;
        saveState();
        render();
      });
    }

    document.getElementById("btn-gen-preview").addEventListener("click", () => {
      state.ui.showGeneratorPreview = !state.ui.showGeneratorPreview;
      saveState();
      render();
    });

    document.getElementById("btn-gen-ics")?.addEventListener("click", () => downloadCalendarIcs(plan));
    document.getElementById("btn-gen-wa")?.addEventListener("click", () => openWhatsAppReminder(post, state.business));

    document.getElementById("gen-upload-photo-input")?.addEventListener("change", (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      resizeUploadImage(file, 1080, async (dataUrl) => {
        post.customImage = dataUrl;
        delete post.publicImageUrl;
        if (isPhpBackendHost()) {
          showToast("Subiendo imagen al servidor...");
          try {
            const upRes = await fetch("api/upload.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ dataUrl })
            });
            const upData = await upRes.json();
            if (upRes.ok && upData?.ok && upData.url) {
              post.publicImageUrl = upData.url;
            }
          } catch {}
        }
        saveState();
        showToast(post.publicImageUrl ? "Imagen subida y lista para Instagram ✓" : "Imagen vinculada a la publicación");
        render();
      });
    });

    const ensurePostPublicImageUrl = async () => {
      if (post.publicImageUrl && /^https?:\/\//i.test(post.publicImageUrl)) return post.publicImageUrl;
      const imgMap = getPlanPostImageMap(plan, state.business);
      const candidate = post.customImage || imgMap[post.id] || getBeautyImageForPost(post, state.business);
      if (candidate && /^https?:\/\//i.test(candidate)) return candidate;
      if (candidate && !String(candidate).startsWith("data:")) {
        return `${window.location.origin}/${String(candidate).replace(/^\/+/, "")}`;
      }
      if (candidate && String(candidate).startsWith("data:") && isPhpBackendHost()) {
        const upRes = await fetch("api/upload.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl: candidate })
        });
        const upText = await upRes.text();
        let upData = null;
        try { upData = upText ? JSON.parse(upText) : null; } catch {}
        if (upRes.ok && upData?.ok && upData.url) {
          post.publicImageUrl = upData.url;
          saveState();
          return upData.url;
        }
        throw new Error(upData?.error || `Error subiendo imagen (HTTP ${upRes.status})`);
      }
      return "";
    };

    let hasConnectedIg = false;
    const isPremiumOrAdmin = state.subscription === "Premium" || state.session?.role === "admin";
    const refreshIgPanel = async () => {
      const statusEl = document.getElementById("gen-ig-status-line");
      const queueEl = document.getElementById("gen-ig-queue");
      if (!statusEl || !isPremiumOrAdmin) return;
      if (!isPhpBackendHost() || !state.session?.email) {
        statusEl.textContent = "La conexión con Instagram funciona en planconect.com (con sesión iniciada).";
        return;
      }
      try {
        const res = await fetch(`api/instagram.php?action=status&email=${encodeURIComponent(state.session.email)}`);
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          statusEl.textContent = "No se pudo consultar api/instagram.php.";
          return;
        }
        hasConnectedIg = !!data.connectedAccount;
        if (data.connectedAccount) {
          statusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="ig-conn-ok"><b>Conectado:</b> @${escapeHtml(data.connectedAccount.igUsername || "Instagram")}</span>
              <button type="button" class="cta ghost sm" style="padding:2px 8px;font-size:11px" id="btn-gen-ig-disconnect">Desconectar</button>
            </div>
          `;
          document.getElementById("btn-gen-ig-disconnect")?.addEventListener("click", async () => {
            await fetch("api/instagram.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "disconnect", email: state.session.email })
            });
            showToast("Instagram desconectado");
            refreshIgPanel();
          });
        } else if (data.configured) {
          statusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <span>Conecta tu cuenta de Instagram Profesional (Empresa o Creador).</span>
              <button type="button" class="cta sm" style="padding:5px 12px;font-size:12px" id="btn-gen-ig-connect">Conectar Instagram</button>
            </div>
          `;
          document.getElementById("btn-gen-ig-connect")?.addEventListener("click", () => {
            window.location.href = `api/instagram.php?action=oauth_start&email=${encodeURIComponent(state.session.email)}`;
          });
        } else {
          statusEl.innerHTML = `Falta configurar <b>Instagram App ID y App Secret</b> en Admin → Seguridad para habilitar el login OAuth (puedes seguir programando en cola).`;
        }

        if (queueEl && Array.isArray(data.scheduledPosts) && data.scheduledPosts.length) {
          queueEl.innerHTML = `
            <div style="margin-top:4px;padding-top:8px;border-top:1px solid #EAE2F6;display:flex;flex-direction:column;gap:6px">
              <b style="font-size:12px">Cola de Instagram (${data.scheduledPosts.length})</b>
              ${data.scheduledPosts.slice(0, 5).map((sp) => `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px">${escapeHtml(sp.publish_at)} · ${escapeHtml((sp.caption || "").slice(0, 32))}</span>
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="chip ${sp.status === "published" ? "ok" : sp.status === "failed" ? "pend" : "car"}" style="font-size:10.5px">${sp.status === "published" ? "Publicado" : sp.status === "failed" ? "Error" : "Programado"}</span>
                    ${sp.status === "scheduled" ? `<button type="button" class="cta ghost sm" style="padding:2px 6px;font-size:10.5px" data-ig-cancel="${escapeHtml(sp.id)}">Quitar</button>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          `;
          queueEl.querySelectorAll("[data-ig-cancel]").forEach((cBtn) => {
            cBtn.onclick = async () => {
              await fetch("api/instagram.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "cancel_scheduled",
                  email: state.session.email,
                  id: Number(cBtn.getAttribute("data-ig-cancel"))
                })
              });
              showToast("Publicación programada cancelada");
              refreshIgPanel();
            };
          });
        } else if (queueEl) {
          queueEl.innerHTML = "";
        }
      } catch {
        statusEl.textContent = "Error al consultar estado de Instagram.";
      }
    };

    refreshIgPanel();

    const submitIgPost = async (publishNow) => {
      if (!isPhpBackendHost() || !state.session?.email) {
        showToast("Disponible en línea en planconect.com.");
        return;
      }
      if (publishNow && !hasConnectedIg) {
        showToast("Primero vincula tu cuenta de Instagram Profesional arriba (botón Conectar Instagram).");
        return;
      }
      const btnId = publishNow ? "btn-gen-ig-publish-now" : "btn-gen-ig-schedule";
      const btn = document.getElementById(btnId);
      const prevTxt = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = publishNow ? "Publicando..." : "Programando..."; }
      try {
        const imageUrl = await ensurePostPublicImageUrl();
        if (!imageUrl) {
          showToast("Sube una imagen real primero (JPG/PNG) para publicar en Instagram.");
          return;
        }
        const cObj = post.content || {};
        const caption = [cObj.titulo, cObj.copy, cObj.cta, cObj.hashtags].filter(Boolean).join("\n\n");
        const scheduledTime = document.getElementById("gen-sched-time")?.value || post.scheduledTime || "19:00";
        post.scheduledTime = scheduledTime;
        post.network = "Instagram";

        const res = await fetch("api/instagram.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "schedule_post",
            publishNow,
            email: state.session.email,
            businessName: state.business.name || "",
            planKey: plan.id || "plan-actual",
            postKey: post.id,
            year: plan.year || new Date().getFullYear(),
            monthLabel: plan.month || plan.shortMonth || "",
            day: post.day,
            scheduledTime,
            imageUrl,
            caption
          })
        });
        const rawText = await res.text();
        let data = null;
        try { data = rawText ? JSON.parse(rawText) : null; } catch {}
        if (res.ok && data?.ok) {
          if (publishNow) {
            post.status = "Publicada";
            showToast(`¡Publicado en Instagram (@${data.igUsername || ""})!`);
          } else {
            post.status = "Programada";
            showToast(data.hasAccount
              ? `Programado en Instagram (@${data.igUsername}) para ${data.publishAt}`
              : `Guardado en cola (${data.publishAt}); conecta tu Instagram para publicarlo.`);
          }
          saveState();
          refreshIgPanel();
        } else {
          showToast(data?.error || `Instagram devolvió error (HTTP ${res.status}). Verifica tu conexión y vuelve a intentar.`);
        }
      } catch (err) {
        showToast(err?.message && !/failed to fetch/i.test(err.message)
          ? err.message
          : "No se pudo conectar con api/instagram.php. Verifica tu conexión.");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
      }
    };

    document.getElementById("btn-gen-ig-schedule")?.addEventListener("click", () => submitIgPost(false));
    document.getElementById("btn-gen-ig-publish-now")?.addEventListener("click", () => submitIgPost(true));

    document.getElementById("btn-gen-sched-save")?.addEventListener("click", () => {
      post.network = document.getElementById("gen-sched-net")?.value || post.network;
      post.scheduledTime = document.getElementById("gen-sched-time")?.value || "19:00";
      post.status = "Programada";
      saveState();
      showToast(`Programado para el día ${post.day} a las ${post.scheduledTime} en ${post.network}`);
      render();
    });

    document.getElementById("btn-gen-open-heatmap")?.addEventListener("click", () => {
      state.ui.showHeatmapView = true;
      state.ui.selectedDay = post.day;
      saveState();
      navigate("calendario");
    });

    document.getElementById("btn-gen-pick-photo")?.addEventListener("click", () => {
      const bank = state.assetsBank || [];
      openModal("Elegir foto de portada para esta publicación", `
        ${bank.length ? `
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px">
            ${bank.map((a) => `
              <button type="button" class="card" style="padding:8px;text-align:left;cursor:pointer" data-pick-asset="${escapeHtml(a.id)}">
                <img src="${escapeHtml(a.img)}" alt="${escapeHtml(a.title)}" style="width:100%;height:86px;object-fit:cover;border-radius:10px;display:block">
                <b style="font-size:12px;display:block;margin-top:6px">${escapeHtml(a.title)}</b>
              </button>
            `).join("")}
          </div>
        ` : `<p class="lead">Todavía no has subido fotos a tu Almacén visual. Súbelas primero en Herramientas de Negocio → Almacén visual.</p>`}
        <div class="foot" style="margin-top:14px">
          ${post.customImage ? `<button type="button" class="cta ghost sm" id="pick-photo-reset">Usar foto automática</button>` : ""}
          <button type="button" class="cta ghost sm" id="pick-photo-close">Cerrar</button>
        </div>
      `, () => {
        document.getElementById("pick-photo-close").onclick = closeModal;
        const resetBtn = document.getElementById("pick-photo-reset");
        if (resetBtn) {
          resetBtn.onclick = () => {
            delete post.customImage;
            saveState();
            closeModal();
            render();
          };
        }
        document.querySelectorAll("[data-pick-asset]").forEach((btn) => {
          btn.onclick = () => {
            const item = bank.find((x) => x.id === btn.getAttribute("data-pick-asset"));
            if (item) {
              post.customImage = item.img;
              delete post.publicImageUrl;
              saveState();
              closeModal();
              showToast("Foto vinculada a la vista previa y al calendario");
              render();
            }
          };
        });
      });
    });

    const copApplyBtn = document.getElementById("btn-cop-apply");
    if (copApplyBtn) {
      copApplyBtn.addEventListener("click", async () => {
        const topic = (document.getElementById("cop-topic")?.value || "").trim();
        const obj = document.getElementById("cop-obj")?.value || post.objective;
        const net = document.getElementById("cop-net")?.value || post.network;
        const fmt = document.getElementById("cop-fmt")?.value || post.format;
        const tone = document.getElementById("cop-tone")?.value || "Cercano";
        if (topic) post.title = topic;
        post.objective = obj;
        post.network = net;
        post.format = fmt;
        post.tone = tone;
        const prevTxt = copApplyBtn.textContent;
        copApplyBtn.disabled = true;
        copApplyBtn.textContent = "Generando con IA...";
        const aiRes = await requestAiGeneration(post, "all");
        if (!aiRes || !aiRes.ok) {
          copApplyBtn.disabled = false;
          copApplyBtn.textContent = prevTxt;
          return;
        }
        if (!aiRes.usedLiveAi && topic) {
          post.content.titulo = `${topic} — lo que nadie te cuenta`;
          post.content.idea = `${topic} (${tone.toLowerCase()}) orientado a ${obj.toLowerCase()} en ${net}.`;
          saveState();
          render();
        }
      });
    }

    document.getElementById("btn-gen-regen-all").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const prevTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Generando con IA...";
      const aiRes = await requestAiGeneration(post, "all");
      if (!aiRes || !aiRes.ok) {
        btn.disabled = false;
        btn.textContent = prevTxt;
      }
    });

    document.getElementById("btn-gen-save-cal").addEventListener("click", () => {
      post.title = post.content.titulo.length > 44 ? post.content.titulo.slice(0, 41) + "..." : post.content.titulo;
      state.ui.selectedDay = post.day;
      saveState();
      showToast("Contenido guardado en el calendario editorial");
    });

    document.getElementById("btn-gen-cycle-format").addEventListener("click", () => {
      const fmts = ["Reel", "Carrusel", "Historia", "Foto"];
      post.format = fmts[(fmts.indexOf(post.format) + 1) % fmts.length];
      saveState();
      render();
    });

    document.getElementById("btn-gen-cycle-net").addEventListener("click", () => {
      const nets = ["Instagram", "TikTok", "Facebook"];
      post.network = nets[(nets.indexOf(post.network) + 1) % nets.length];
      saveState();
      render();
    });

    document.querySelectorAll("[data-gen-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.editingField = btn.getAttribute("data-gen-edit");
        render();
        const ta = document.getElementById("gen-edit-textarea");
        if (ta) ta.focus();
      });
    });

    const saveFieldBtn = document.getElementById("gen-save-field");
    if (saveFieldBtn) {
      saveFieldBtn.addEventListener("click", () => {
        const field = state.ui.editingField;
        const val = document.getElementById("gen-edit-textarea").value;
        if (field === "guion") {
          post.content.guion = val.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        } else {
          post.content[field] = val.trim();
        }
        state.ui.editingField = null;
        saveState();
        showToast("Bloque actualizado");
        render();
      });
    }

    const cancelFieldBtn = document.getElementById("gen-cancel-field");
    if (cancelFieldBtn) {
      cancelFieldBtn.addEventListener("click", () => {
        state.ui.editingField = null;
        render();
      });
    }

    document.querySelectorAll("[data-gen-regen]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const field = btn.getAttribute("data-gen-regen");
        const prevTxt = btn.textContent;
        btn.disabled = true;
        btn.textContent = "IA...";
        const aiRes = await requestAiGeneration(post, field);
        if (!aiRes || !aiRes.ok) {
          btn.disabled = false;
          btn.textContent = prevTxt;
        }
      });
    });

    document.querySelectorAll("[data-gen-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const field = btn.getAttribute("data-gen-copy");
        const val = field === "guion" ? (post.content.guion || []).join("\n") : post.content[field];
        copyToClipboard(val || "", field.toUpperCase());
      });
    });
  }

  function bindActivosEvents() {
    document.querySelectorAll("[data-act-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assetsFilter = btn.getAttribute("data-act-filter") || "Todas";
        render();
      });
    });

    const uploadInput = document.getElementById("act-upload-input");
    if (uploadInput) {
      uploadInput.addEventListener("change", () => {
        const file = uploadInput.files && uploadInput.files[0];
        if (!file) return;
        const service = document.getElementById("act-new-service")?.value || "Salón / Balayage";
        const stage = document.getElementById("act-new-stage")?.value || "Antes y Después";
        resizeLogoFile(file, (dataUrl) => {
          state.assetsBank = state.assetsBank || [];
          state.assetsBank.unshift({
            id: "ast-" + Date.now(),
            service,
            stage,
            title: file.name.replace(/\.[^.]+$/, "").slice(0, 36) || service,
            img: dataUrl
          });
          saveState();
          showToast(`Archivo agregado a "${service}"`);
          render();
        });
      });
    }

    document.querySelectorAll("[data-act-schedule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (state.assetsBank || []).find((a) => a.id === btn.getAttribute("data-act-schedule"));
        if (!item) return;
        const plan = getActivePlan();
        const used = new Set(plan.posts.map((p) => p.day));
        let day = plan.todayDay || 3;
        while (used.has(day) && day < plan.daysInMonth) day++;
        const newPost = {
          id: "astp_" + Date.now(),
          day,
          weekday: getWeekdayName(plan, day),
          title: item.title,
          format: "Carrusel",
          network: state.business.networks[0] || "Instagram",
          line: "Antes y después",
          customImage: item.img,
          objective: "Mostrar resultados reales",
          status: "Pendiente",
          metricsRegistered: false,
          metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
          content: {
            idea: `${item.stage} de ${item.service}: ${item.title}`,
            titulo: `${item.stage}: ${item.title}`,
            copy: `Mira este resultado real en ${state.business.name}. Agenda tu cita por ${state.business.bookingChannel || "WhatsApp"}.`,
            cta: `Agenda tu cita por ${state.business.bookingChannel || "WhatsApp"}.`,
            guion: [
              `Gancho: "Mira el cambio real en ${item.service}"`,
              `Plano detalle del ${item.stage.toLowerCase()} con luz natural`,
              `CTA directo a tu WhatsApp`
            ],
            hashtags: localHashtagPack(state.business)
          }
        };
        plan.posts = plan.posts.filter((p) => p.day !== day);
        plan.posts.push(newPost);
        state.ui.selectedDay = day;
        saveState();
        showToast(`Programado en el día ${day} del calendario`);
        navigate("calendario");
      });
    });

    document.querySelectorAll("[data-act-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-act-del");
        state.assetsBank = (state.assetsBank || []).filter((a) => a.id !== id);
        saveState();
        showToast("Archivo eliminado del banco");
        render();
      });
    });

    const cityInput = document.getElementById("act-city");
    if (cityInput) {
      cityInput.addEventListener("input", () => {
        state.business.location = cityInput.value.trim() || "Tu ciudad";
        const box = document.getElementById("act-hashtags-box");
        if (box) box.textContent = localHashtagPack(state.business);
        saveState();
      });
    }

    const copyTagsBtn = document.getElementById("btn-act-copy-tags");
    if (copyTagsBtn) {
      copyTagsBtn.addEventListener("click", () => {
        copyToClipboard(localHashtagPack(state.business), "Hashtags locales");
      });
    }

    document.querySelectorAll("[data-copy-tpl]").forEach((el) => {
      el.addEventListener("click", () => {
        copyToClipboard(el.getAttribute("data-copy-tpl") || "", "Plantilla");
      });
    });
  }

  function bindBioEvents() {
    const bookBtn = document.getElementById("btn-bio-book");
    if (bookBtn) {
      bookBtn.addEventListener("click", () => {
        state.funnel = state.funnel || { linkClicks: 64, whatsappBookings: 19 };
        state.funnel.linkClicks = Number(state.funnel.linkClicks || 0) + 1;
        state.funnel.whatsappBookings = Number(state.funnel.whatsappBookings || 0) + 1;
        saveState();
        const rawWa = (state.business.socialLinks?.whatsapp || "593990000000").replace(/\D/g, "");
        const msg = encodeURIComponent(`Hola ${state.business.name}, vengo de su Link-in-Bio y quiero agendar una cita.`);
        window.open(`https://wa.me/${rawWa}?text=${msg}`, "_blank", "noopener");
        showToast("Clic y cita registrados en tu embudo");
      });
    }
  }

  function bindSeguimientoEvents() {
    const plan = getActivePlan();
    const sel = document.getElementById("seg-post-select");
    if (sel) {
      sel.addEventListener("change", () => {
        state.ui.selectedTrackingPostId = sel.value;
        saveState();
        render();
      });
    }

    const copyBioBtn = document.getElementById("btn-seg-copy-bio");
    if (copyBioBtn) {
      copyBioBtn.addEventListener("click", () => {
        const bioUrl = `${window.location.origin}${window.location.pathname}#bio`;
        copyToClipboard(bioUrl, "Enlace Link-in-Bio");
      });
    }

    function saveMetrics() {
      const viewsVal = Number(document.getElementById("seg-views-total")?.value || 0);
      const bookingsVal = Number(document.getElementById("seg-bookings-total")?.value || 0);
      if (plan.posts[0]) {
        plan.posts[0].metrics = plan.posts[0].metrics || {};
        plan.posts[0].metrics.views = Math.max(0, viewsVal - plan.posts.slice(1).reduce((s, p) => s + (Number(p.metrics?.views || p.metrics?.reach) || 0), 0));
      }
      state.funnel = {
        linkClicks: Math.max(bookingsVal * 2, Number(state.funnel?.linkClicks || 0)),
        whatsappBookings: bookingsVal
      };
      state.business.bookingCount = bookingsVal;
      saveState();
      showToast("Seguimiento de resultados actualizado");
      render();
    }

    document.getElementById("btn-seg-save").addEventListener("click", saveMetrics);
    document.getElementById("btn-seg-save-top").addEventListener("click", saveMetrics);
    document.getElementById("btn-seg-export").addEventListener("click", () => downloadPlanCSV(plan));

    document.querySelectorAll("[data-seg-row]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        state.ui.selectedTrackingPostId = row.getAttribute("data-seg-row");
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-seg-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-seg-toggle"));
        if (post) {
          post.status = post.status === "Publicada" ? "Pendiente" : "Publicada";
          saveState();
          showToast(`Estado actualizado a ${post.status}`);
          render();
        }
      });
    });

    document.querySelectorAll("[data-val-utility]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.valUtility = Number(btn.getAttribute("data-val-utility") || 5);
        render();
      });
    });
    document.querySelectorAll("[data-val-ease]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.valEase = Number(btn.getAttribute("data-val-ease") || 5);
        render();
      });
    });
    document.getElementById("btn-val-submit")?.addEventListener("click", async () => {
      const utility = Number(state.ui.valUtility || 0);
      const ease = Number(state.ui.valEase || 0);
      if (!utility || !ease) {
        showToast("Selecciona las estrellas de utilidad y facilidad");
        return;
      }
      const comment = (document.getElementById("val-comment")?.value || "").trim();
      const todayStr = formatDateEs();
      state.adminData.validationFeedback = state.adminData.validationFeedback || [];
      state.adminData.validationFeedback.unshift({
        id: "VAL-" + Date.now(),
        businessName: state.business.name || "Emprendimiento nuevo",
        type: getActiveBusinessTypeLabel(state.business) || "Sin definir",
        utility,
        ease,
        comment,
        date: todayStr
      });
      if (isPhpBackendHost() && state.session?.email) {
        fetch("api/state.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit_feedback",
            email: state.session.email,
            businessName: state.business.name || "Emprendimiento nuevo",
            type: getActiveBusinessTypeLabel(state.business) || "Sin definir",
            owner: state.session.userName || "Usuario",
            utility,
            ease,
            comment,
            sendTicket: false
          })
        }).catch(() => {});
      }
      state.ui.valUtility = 0;
      state.ui.valEase = 0;
      saveState();
      showToast("¡Gracias! Tu opinión nos ayuda a seguir mejorando");
      render();
    });

    document.getElementById("btn-val-contact-support")?.addEventListener("click", () => {
      openModal("Contactar a soporte", `
        <p class="lead">Cuéntanos tu consulta o inconveniente y nuestro equipo lo revisará.</p>
        <div style="display:flex;flex-direction:column;gap:12px;margin-top:12px">
          <label class="f">Categoría
            <select id="sup-modal-cat">
              <option value="Consulta">Consulta</option>
              <option value="Error">Error técnico</option>
              <option value="Facturación">Pagos / PayPhone</option>
              <option value="Sugerencia">Sugerencia</option>
            </select>
          </label>
          <label class="f">Asunto
            <input type="text" id="sup-modal-subj" placeholder="Ej. Duda con programación o calendario">
          </label>
          <label class="f">Mensaje
            <textarea id="sup-modal-msg" placeholder="Describe brevemente en qué te podemos ayudar..." style="min-height:92px"></textarea>
          </label>
        </div>
        <div class="foot" style="margin-top:14px">
          <button type="button" class="cta ghost sm" id="sup-modal-cancel">Cancelar</button>
          <button type="button" class="cta sm" id="sup-modal-send">Enviar a soporte</button>
        </div>
      `, () => {
        document.getElementById("sup-modal-cancel").onclick = closeModal;
        document.getElementById("sup-modal-send").onclick = () => {
          const cat = document.getElementById("sup-modal-cat").value || "Consulta";
          const subj = document.getElementById("sup-modal-subj").value.trim();
          const msg = document.getElementById("sup-modal-msg").value.trim();
          if (!msg) return showToast("Escribe tu consulta para enviarla a soporte");
          const todayStr = formatDateEs();
          state.adminData.supportTickets = state.adminData.supportTickets || [];
          state.adminData.supportTickets.unshift({
            id: "TCK-" + Math.floor(210 + Math.random() * 789),
            businessName: state.business.name || "Emprendimiento nuevo",
            owner: state.session.userName || "Usuario",
            category: cat,
            subject: subj || msg.slice(0, 48),
            message: msg,
            date: todayStr,
            status: "Abierto",
            reply: ""
          });
          if (isPhpBackendHost() && state.session?.email) {
            fetch("api/state.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "submit_feedback",
                email: state.session.email,
                businessName: state.business.name || "Emprendimiento nuevo",
                type: getActiveBusinessTypeLabel(state.business) || "Sin definir",
                owner: state.session.userName || "Usuario",
                utility: Number(state.ui.valUtility || 5),
                ease: Number(state.ui.valEase || 5),
                comment: `[${cat}] ${subj ? subj + ": " : ""}${msg}`,
                sendTicket: true
              })
            }).catch(() => {});
          }
          saveState();
          closeModal();
          showToast("Ticket enviado a Soporte técnico");
        };
      });
    });

    document.querySelectorAll("[data-seg-open-gen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-seg-open-gen"));
        if (post) openPostInGenerator(post);
      });
    });
  }

  function bindHistorialEvents() {
    document.getElementById("btn-hist-new").addEventListener("click", () => {
      openModal("Crear nuevo plan mensual", `
        <div style="display:flex;flex-direction:column;gap:12px">
          <label class="f">Nombre del plan<input type="text" id="nh-name" value="Plan de enero 2027"></label>
          <label class="f">Mes y año<input type="text" id="nh-month" value="Enero 2027"></label>
          <div>
            <span class="lbl">Redes sociales</span>
            <div class="filters" style="margin-top:6px">
              ${["Instagram", "TikTok", "Facebook", "WhatsApp Business"].map((n) => `
                <button type="button" class="social-chip nh-net ${n === "Instagram" || n === "TikTok" ? "on" : ""}" data-net="${n}" title="${n}">${renderSocialIcon(n, 22)}</button>
              `).join("")}
            </div>
          </div>
          <div class="foot" style="margin-top:10px">
            <button type="button" class="cta ghost sm" id="nh-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="nh-save">Crear y abrir</button>
          </div>
        </div>
      `, () => {
        document.querySelectorAll(".nh-net").forEach((b) => b.onclick = () => b.classList.toggle("on"));
        document.getElementById("nh-cancel").onclick = closeModal;
        document.getElementById("nh-save").onclick = () => {
          const name = document.getElementById("nh-name").value.trim() || "Nuevo plan mensual";
          const monthLabel = document.getElementById("nh-month").value.trim() || "Enero 2027";
          const nets = Array.from(document.querySelectorAll(".nh-net.on")).map((b) => b.getAttribute("data-net"));
          const newPlan = {
            id: "plan-" + Date.now(),
            name,
            monthLabel,
            shortMonth: monthLabel.slice(0, 3).toLowerCase(),
            year: 2027,
            startOffset: 4,
            daysInMonth: 31,
            todayDay: 1,
            networks: nets.length ? nets : ["Instagram"],
            status: "Activo",
            posts: []
          };
          state.plans.forEach((p) => { if (p.status === "Activo") p.status = "Archivado"; });
          state.plans.unshift(newPlan);
          state.activePlanId = newPlan.id;
          buildCalendarFromLines(newPlan);
          saveState();
          closeModal();
          showToast(`"${name}" creado y activado`);
          navigate("calendario");
        };
      });
    });

    document.querySelectorAll("[data-plan-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-plan-view");
        state.activePlanId = id;
        const plan = getActivePlan();
        state.ui.selectedDay = plan.posts[0]?.day || 1;
        state.ui.activePostId = plan.posts[0]?.id || null;
        saveState();
        showToast(`Mostrando "${plan.name}"`);
        navigate("calendario");
      });
    });

    document.querySelectorAll("[data-plan-dup]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const src = state.plans.find((p) => p.id === btn.getAttribute("data-plan-dup"));
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = "plan-" + Date.now();
        copy.name = `${src.name} (copia)`;
        copy.status = "Borrador";
        copy.posts.forEach((p, idx) => {
          p.id = `${copy.id}_p${idx}`;
          p.status = "Pendiente";
          p.metricsRegistered = false;
        });
        state.plans.unshift(copy);
        saveState();
        showToast(`Plan duplicado: "${copy.name}"`);
        render();
      });
    });

    document.querySelectorAll("[data-plan-pdf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plan = state.plans.find((p) => p.id === btn.getAttribute("data-plan-pdf"));
        if (plan) exportPlanPDF(plan);
      });
    });

    document.querySelectorAll("[data-plan-excel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plan = state.plans.find((p) => p.id === btn.getAttribute("data-plan-excel"));
        if (plan) downloadPlanCSV(plan);
      });
    });
  }

  function bindPlanesEvents() {
    document.getElementById("btn-pp-dismiss-notice")?.addEventListener("click", () => {
      state.ui.payphoneNotice = null;
      delete state.pendingExpiredNotice;
      saveState();
      render();
    });

    const activatePlanLocally = (planName, payMethod, payRef, payStatus, noticeTx = "", renewalInfo = null) => {
      const prevPlan = state.subscription || "Sin plan";
      state.subscription = planName;
      delete state.pendingExpiredNotice;
      const isFree = !planName || ["Gratis", "Free", "Sin plan"].includes(planName);

      let renewalDate = "—";
      let daysLeft = null;
      if (!isFree) {
        if (renewalInfo?.renewalDate) {
          renewalDate = renewalInfo.renewalDate;
          daysLeft = renewalInfo.daysLeft !== undefined && renewalInfo.daysLeft !== null ? Number(renewalInfo.daysLeft) : 30;
        } else {
          const curStatus = getSubscriptionStatus();
          let baseMs = Date.now();
          if (prevPlan === planName && curStatus.renewalDate !== "—") {
            const curParsed = parseEsDate(curStatus.renewalDate);
            const nowD = new Date();
            const todayStart = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate(), 0, 0, 0, 0);
            if (curParsed && curParsed.getTime() >= todayStart.getTime()) {
              baseMs = curParsed.getTime();
            }
          }
          const newExp = new Date(baseMs + 30 * 86400000);
          renewalDate = formatDateEs(newExp);
          const nowD = new Date();
          const todayStart = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate(), 0, 0, 0, 0);
          daysLeft = Math.round((newExp.getTime() - todayStart.getTime()) / 86400000);
        }
      }

      state.session = state.session || {};
      state.session.subscriptionMeta = {
        plan: planName,
        renewalDate,
        daysLeft,
        expiringSoon: daysLeft !== null && daysLeft >= 0 && daysLeft <= 5,
        expiredNotice: ""
      };

      const mainAcc = (state.adminData?.accounts || []).find(
        (a) => a.isMainDemo || a.businessName === state.business.name
      );
      if (mainAcc) {
        mainAcc.plan = planName;
        mainAcc.renewalDate = renewalDate;
      }

      const now = new Date();
      const monthsEs = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
      const dateEs = `${String(now.getDate()).padStart(2, "0")} ${monthsEs[now.getMonth()]} ${now.getFullYear()}`;
      const hhmm = now.toTimeString().slice(0, 5);

      state.adminData.planChanges.unshift({
        id: "CHG-" + Math.floor(400 + Math.random() * 599),
        date: `${dateEs} · ${hhmm}`,
        businessName: state.business.name || "Emprendimiento",
        fromPlan: prevPlan,
        toPlan: planName,
        actor: payMethod || "Cliente (Mi Plan)"
      });

      const price = getPlanPrice(planName);
      if (price > 0) {
        state.adminData.payments.unshift({
          id: noticeTx || ("PAY-" + Math.floor(1100 + Math.random() * 899)),
          invoice: payRef || noticeTx || undefined,
          date: dateEs,
          businessName: state.business.name || "Emprendimiento",
          plan: planName,
          amount: price,
          method: payMethod || "PayPhone (Tarjeta / App)",
          status: payStatus || (payRef ? "Pagado" : "Pendiente")
        });
      }

      if (noticeTx) {
        state.ui.payphoneNotice = {
          status: "approved",
          plan: planName,
          tx: noticeTx
        };
      } else {
        state.ui.payphoneNotice = null;
      }
      saveState();
      closeModal();
      showToast(prevPlan === planName && !isFree
        ? `Plan ${displayPlanName(planName)} renovado hasta el ${renewalDate}`
        : `Plan ${displayPlanName(planName)} activado correctamente`);
      render();
    };

    document.querySelectorAll("[data-choose-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planName = btn.getAttribute("data-choose-plan");
        const isFreePlan = !planName || ["Gratis", "Free", "Sin plan"].includes(planName);
        const isRenewal = state.subscription === planName && !isFreePlan;
        if (state.subscription === planName && isFreePlan) {
          showToast(`Ya tienes activo el plan ${displayPlanName(planName)}`);
          return;
        }
        const subStatus = getSubscriptionStatus();
        const isDowngradeToFree = planName === "Gratis" && state.subscription && state.subscription !== "Gratis";
        const priceCheck = getPlanPrice(planName);
        const ppCfg = state.adminData?.payphoneConfig || {};
        const ppReady = ppCfg.enabled !== false && !!ppCfg.storeId && !!ppCfg.hasToken;
        const methods = ["PayPhone (Tarjeta / App)"];

        const modalTitle = isDowngradeToFree
          ? "Pasar a plan Gratuito"
          : (isRenewal ? `Renovar plan ${displayPlanName(planName)}` : `Activar plan ${displayPlanName(planName)}`);
        const modalLead = isRenewal
          ? `¿Deseas extender tu plan <b>${escapeHtml(displayPlanName(planName))}</b> por 30 días adicionales para <b>${escapeHtml(state.business.name || "tu negocio")}</b>?${subStatus.renewalDate !== "—" ? ` <span class="hint">(Vigencia actual hasta ${escapeHtml(subStatus.renewalDate)})</span>` : ""}`
          : `¿Deseas activar el plan <b>${escapeHtml(displayPlanName(planName))}</b> para <b>${escapeHtml(state.business.name || "tu negocio")}</b>?`;

        openModal(modalTitle, `
          <p class="lead">${modalLead}</p>
          ${isDowngradeToFree ? `
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
              <label class="f">Cuéntanos brevemente por qué cancelas tu plan pago
                <select id="pl-cancel-reason">
                  <option value="No tengo tiempo para grabar">No tengo tiempo para grabar</option>
                  <option value="Se me hace caro">Se me hace caro</option>
                  <option value="Ya llené mi agenda este mes">Ya llené mi agenda este mes</option>
                  <option value="Prefiero otra herramienta">Prefiero otra herramienta</option>
                </select>
              </label>
              <label class="f">Comentario opcional<input type="text" id="pl-cancel-detail" placeholder="¿Qué podríamos mejorar para ti?"></label>
            </div>
          ` : priceCheck > 0 ? `
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
              <div class="${ppReady ? "pp-notice-live" : "pp-notice-test"}">
                ${ppReady
                  ? `<b>Pago seguro en línea con PayPhone:</b> Paga al instante con tarjeta o saldo PayPhone${ppCfg.taxPct > 0 ? ` (incluye IVA ${ppCfg.taxPct}%)` : ""}.`
                  : `<b>Pasarela PayPhone en modo prueba:</b> Aún no ingresas Token y StoreID en Administración, así que podrás simular el pago sin cargo real.`}
              </div>
              <input type="hidden" id="pl-pay-method" value="PayPhone (Tarjeta / App)">
              <div id="pl-payphone-feedback" class="pp-feedback-box" style="display:none"></div>
            </div>
          ` : `<p class="hint" style="margin-top:8px">El plan Free se activa al instante sin costo.</p>`}
          <div class="foot" style="margin-top:16px">
            <button type="button" class="cta ghost sm" id="pl-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="pl-confirm">${priceCheck > 0 && !isDowngradeToFree ? `Pagar $${priceCheck} con PayPhone` : `Confirmar plan ${escapeHtml(displayPlanName(planName))}`}</button>
          </div>
        `, () => {
          document.getElementById("pl-cancel").onclick = closeModal;
          const methodEl = document.getElementById("pl-pay-method");
          const feedbackEl = document.getElementById("pl-payphone-feedback");
          const confirmBtn = document.getElementById("pl-confirm");

          const resetConfirmBtn = () => {
            if (confirmBtn && priceCheck > 0 && !isDowngradeToFree) {
              confirmBtn.textContent = ppReady
                ? `${isRenewal ? "Renovar" : "Pagar"} $${priceCheck} con PayPhone`
                : `Probar ${isRenewal ? "renovación" : "pago"} PayPhone ($${priceCheck})`;
            }
          };

          resetConfirmBtn();

          confirmBtn.onclick = async () => {
            if (isDowngradeToFree) {
              state.adminData.cancellationSurveys = state.adminData.cancellationSurveys || [];
              state.adminData.cancellationSurveys.unshift({
                id: "CAN-" + Math.floor(20 + Math.random() * 80),
                date: new Date().toLocaleDateString("es-EC"),
                businessName: state.business.name || "Emprendimiento",
                plan: state.subscription || "Pro",
                reason: document.getElementById("pl-cancel-reason")?.value || "No especificado",
                detail: document.getElementById("pl-cancel-detail")?.value.trim() || ""
              });
              activatePlanLocally(planName, "Cambio a Gratis", "", "Pagado");
              return;
            }

            if (priceCheck <= 0) {
              activatePlanLocally(planName, "Gratis", "", "Pagado");
              return;
            }

            const payMethod = methodEl?.value || "PayPhone (Tarjeta / App)";

            const showSandboxPrompt = (msg) => {
              if (!feedbackEl) return;
              feedbackEl.style.display = "block";
              feedbackEl.innerHTML = `
                <p class="pp-status-muted">${escapeHtml(msg)}</p>
                <button type="button" class="cta sm" id="pl-sim-approve">Simular pago aprobado (Modo prueba)</button>
              `;
              document.getElementById("pl-sim-approve").onclick = async () => {
                const simBtn = document.getElementById("pl-sim-approve");
                simBtn.disabled = true;
                simBtn.textContent = "Activando plan...";
                let txId = "DEMO-" + Math.floor(10000 + Math.random() * 89999);
                let renInfo = null;
                if (isPhpBackendHost()) {
                  try {
                    const simRes = await fetch("api/payphone.php", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "simulate_approve",
                        email: state.session?.email || "",
                        businessName: state.business.name || "Emprendimiento",
                        planId: planName,
                        planTitle: displayPlanName(planName),
                        amountUsd: priceCheck
                      })
                    });
                    const simData = await simRes.json();
                    if (simData?.clientTxId) txId = simData.clientTxId;
                    if (simData?.renewalDate) renInfo = { renewalDate: simData.renewalDate, daysLeft: simData.daysLeft };
                  } catch {}
                }
                activatePlanLocally(planName, "PayPhone (Prueba)", txId, "Pagado", txId, renInfo);
              };
            };

            if (!isPhpBackendHost()) {
              showSandboxPrompt("Estás en vista local sin servidor PHP. Puedes probar aquí el flujo completo simulando la aprobación de PayPhone.");
              return;
            }

            confirmBtn.disabled = true;
            confirmBtn.textContent = "Cargando cajita de pago PayPhone...";
            if (feedbackEl) feedbackEl.style.display = "none";

            try {
              const useInlineBox = typeof window.PPaymentButtonBox === "function";
              const res = await fetch("api/payphone.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: useInlineBox ? "box_prepare" : "prepare",
                  email: state.session?.email || "",
                  businessName: state.business.name || "Emprendimiento",
                  planId: planName,
                  planTitle: displayPlanName(planName),
                  amountUsd: priceCheck
                })
              });
              const data = await res.json();

              if (res.ok && data?.ok && data.mode === "live_box" && data.boxConfig && useInlineBox && feedbackEl) {
                confirmBtn.style.display = "none";
                if (methodEl) methodEl.disabled = true;
                feedbackEl.style.display = "block";
                feedbackEl.style.background = "transparent";
                feedbackEl.style.border = "0";
                feedbackEl.style.padding = "0";
                feedbackEl.innerHTML = `
                  <div class="ig-conn-ok" style="font-size:12.5px;margin-bottom:6px;font-weight:600">
                    💳 Completa tu pago aquí mismo sin salir de PlanConect (Ref: ${escapeHtml(data.clientTxId)})
                  </div>
                  <div class="pp-box-shell"><div id="pp-button"></div></div>
                `;
                try {
                  const ppb = new window.PPaymentButtonBox({
                    ...data.boxConfig,
                    showPaymentMethodSelector: true,
                    showCardPayment: true,
                    showPayphonePayment: true,
                    showCashPayment: false,
                    showMainButton: true,
                    isAsyncResponse: false
                  });
                  if (typeof ppb.onCompletedPayment === "function") {
                    ppb.onCompletedPayment(async (detail) => {
                      const ppTxId = Number(detail?.transactionId || detail?.id || 0);
                      const cTx = detail?.clientTransactionId || data.clientTxId;
                      if (!ppTxId) return;
                      try {
                        const cRes = await fetch("api/payphone.php", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "box_confirm", id: ppTxId, clientTxId: cTx })
                        });
                        const cData = await cRes.json();
                        if (cRes.ok && cData?.approved) {
                          const rInfo = cData?.renewalDate ? { renewalDate: cData.renewalDate, daysLeft: cData.daysLeft } : null;
                          activatePlanLocally(planName, "PayPhone Cajita", cTx, "Pagado", cTx, rInfo);
                        }
                      } catch {}
                    });
                  }
                  ppb.render("pp-button");
                } catch (boxErr) {
                  confirmBtn.style.display = "";
                  confirmBtn.disabled = false;
                  if (methodEl) methodEl.disabled = false;
                  resetConfirmBtn();
                  feedbackEl.innerHTML = `<span class="pp-status-err">No se pudo renderizar la cajita PayPhone (${escapeHtml(boxErr?.message || "")}).</span>`;
                }
                return;
              }

              if (res.ok && data?.ok && data.mode === "live" && data.checkoutUrl) {
                showToast("Abriendo checkout PayPhone...");
                window.location.href = data.checkoutUrl;
                return;
              }

              confirmBtn.disabled = false;
              resetConfirmBtn();

              if (res.ok && data?.ok && data.mode === "sandbox_ready") {
                showSandboxPrompt(data.message || "PayPhone está listo en el servidor, pero faltan Token y StoreID en Administración para cobrar de verdad.");
                return;
              }

              const errMsg = data?.error || "No se pudo iniciar el pago con PayPhone.";
              if (feedbackEl) {
                feedbackEl.style.display = "block";
                feedbackEl.innerHTML = `<span class="pp-status-err"><b>Error PayPhone:</b> ${escapeHtml(errMsg)}</span>`;
              }
              showToast(errMsg);
            } catch {
              confirmBtn.disabled = false;
              resetConfirmBtn();
              const netMsg = "No se pudo conectar con api/payphone.php. Verifica tu conexión e intenta nuevamente.";
              if (feedbackEl) {
                feedbackEl.style.display = "block";
                feedbackEl.innerHTML = `<span class="pp-status-err">${escapeHtml(netMsg)}</span>`;
              }
            }
          };
        });
      });
    });
  }

  function bindAdminEvents() {
    if (state.session.role !== "admin") return;
    const adm = state.adminData;

    document.querySelectorAll("[data-adm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminTab = btn.getAttribute("data-adm-tab");
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-adm-regperiod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminRegPeriod = btn.getAttribute("data-adm-regperiod") || "mensual";
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-adm-ufilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminUserStatusFilter = btn.getAttribute("data-adm-ufilter");
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-adm-tfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminTicketFilter = btn.getAttribute("data-adm-tfilter");
        saveState();
        render();
      });
    });

    const tCatSel = document.getElementById("adm-tcat-filter");
    if (tCatSel) {
      tCatSel.addEventListener("change", () => {
        state.ui.adminTicketCatFilter = tCatSel.value || "Todas";
        saveState();
        render();
      });
    }

    const searchInp = document.getElementById("adm-search");
    if (searchInp) {
      searchInp.addEventListener("input", () => {
        state.ui.adminSearch = searchInp.value;
        render();
        const nextInp = document.getElementById("adm-search");
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
        }
      });
    }

    document.querySelectorAll("[data-adm-acc-plan]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const acc = adm.accounts.find((a) => a.id === sel.getAttribute("data-adm-acc-plan"));
        if (!acc) return;
        const oldPlan = acc.plan;
        const newPlan = sel.value;
        acc.plan = newPlan;
        if (acc.isMainDemo) state.subscription = newPlan;
        const hhmm = new Date().toTimeString().slice(0, 5);
        adm.planChanges = adm.planChanges || [];
        adm.planChanges.unshift({
          id: "CHG-" + Math.floor(400 + Math.random() * 599),
          date: `${formatDateEs()} · ${hhmm}`,
          businessName: acc.businessName,
          fromPlan: oldPlan,
          toPlan: newPlan,
          actor: "Administración"
        });
        recordAdminActivity("Cambio de plan de usuario", `${acc.businessName}: ${displayPlanName(oldPlan)} → ${displayPlanName(newPlan)}`);
        saveState();
        showToast(`Plan de ${acc.businessName} actualizado a ${displayPlanName(newPlan)}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-set-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [id, nextStatus] = (btn.getAttribute("data-adm-set-status") || "").split(":");
        const acc = adm.accounts.find((a) => a.id === id);
        if (!acc || !nextStatus) return;
        acc.status = nextStatus;
        recordAdminActivity("Estado de cuenta actualizado", `${acc.businessName} (${acc.email}) → ${nextStatus}`);
        saveState();
        showToast(`Cuenta ${acc.businessName}: ${nextStatus}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-del-user]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetEmail = (btn.getAttribute("data-adm-del-user") || "").trim().toLowerCase();
        const acc = adm.accounts.find((a) => String(a.email || "").toLowerCase() === targetEmail);
        if (!targetEmail || !acc) return;
        openModal("Eliminar cuenta de usuario", `
          <p class="lead">¿Seguro que deseas eliminar permanentemente a <b>${escapeHtml(acc.owner || targetEmail)}</b> (<b>${escapeHtml(acc.businessName || targetEmail)}</b>)?</p>
          <p class="hint">Se borrará su registro de usuario y su emprendimiento de la base de datos.</p>
          <div class="foot" style="margin-top:16px">
            <button type="button" class="cta ghost sm" id="du-cancel">Cancelar</button>
            <button type="button" class="cta sm" style="background:#B42318;border-color:#B42318" id="du-confirm">Eliminar usuario</button>
          </div>
        `, () => {
          document.getElementById("du-cancel").onclick = closeModal;
          document.getElementById("du-confirm").onclick = async () => {
            const cBtn = document.getElementById("du-confirm");
            if (cBtn) {
              cBtn.disabled = true;
              cBtn.textContent = "Eliminando...";
            }
            if (isPhpBackendHost() && state.session?.email) {
              try {
                const res = await fetch("api/state.php", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "delete_user",
                    email: state.session.email,
                    targetEmail
                  })
                });
                const data = await res.json();
                if (!res.ok || !data?.ok) {
                  showToast(data?.error || "No se pudo eliminar en el servidor");
                  if (cBtn) { cBtn.disabled = false; cBtn.textContent = "Eliminar usuario"; }
                  return;
                }
              } catch {
                showToast("Error de conexión al eliminar usuario");
                if (cBtn) { cBtn.disabled = false; cBtn.textContent = "Eliminar usuario"; }
                return;
              }
            }
            adm.accounts = adm.accounts.filter((a) => String(a.email || "").toLowerCase() !== targetEmail);
            saveState();
            closeModal();
            showToast(`Usuario ${targetEmail} eliminado`);
            render();
          };
        });
      });
    });

    const addBizBtn = document.getElementById("btn-adm-add-biz");
    if (addBizBtn) {
      addBizBtn.addEventListener("click", () => {
        openModal("Registrar usuario / emprendimiento", `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Nombre de la usuaria<input type="text" id="ab-owner" placeholder="Ej. Andrea León"></label>
            <label class="f">Correo electrónico<input type="email" id="ab-email" placeholder="andrea@glamour.ec"></label>
            <label class="f">Nombre del emprendimiento<input type="text" id="ab-name" placeholder="Ej. Glamour Spa"></label>
            <label class="f">Especialidad / categoría
              <select id="ab-niche">
                ${getAvailableBusinessTypes().map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}
              </select>
            </label>
            <label class="f">Plan inicial
              <select id="ab-plan">
                ${Object.keys(adm.plansConfig || { Gratis: 1, "Básico": 1, Pro: 1, Premium: 1 }).map((pl) => `<option value="${escapeHtml(pl)}">${escapeHtml(displayPlanName(pl))} ($${getPlanPrice(pl)})</option>`).join("")}
              </select>
            </label>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="ab-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="ab-save">Registrar</button>
            </div>
          </div>
        `, () => {
          document.getElementById("ab-cancel").onclick = closeModal;
          document.getElementById("ab-save").onclick = () => {
            const businessName = document.getElementById("ab-name").value.trim();
            if (!businessName) return showToast("Ingresa el nombre del emprendimiento");
            const owner = document.getElementById("ab-owner").value.trim() || "Emprendedora";
            const email = (document.getElementById("ab-email").value.trim() || "").toLowerCase();
            if (!email || !email.includes("@")) return showToast("Ingresa un correo electrónico válido");
            if ((adm.accounts || []).some((a) => String(a.email || "").trim().toLowerCase() === email)) {
              return showToast("Ya existe una cuenta registrada con ese correo");
            }
            const type = document.getElementById("ab-niche").value || "Salón de belleza";
            const plan = document.getElementById("ab-plan").value || "Gratis";
            const now = new Date();
            const mo = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][now.getMonth()];
            adm.accounts.unshift({
              id: "acc-" + Date.now(),
              businessName,
              owner,
              email,
              type,
              plan,
              status: "Activo",
              renewalDate: "08 ene 2027",
              registeredAt: `${String(now.getDate()).padStart(2, "0")} ${mo} ${now.getFullYear()}`,
              tokensUsed: 0,
              scriptsCount: 0,
              aiLimited: false
            });
            recordAdminActivity("Nuevo usuario registrado", `${owner} · ${businessName} (${type})`);
            saveState();
            closeModal();
            showToast(`Usuario "${owner}" registrado`);
            render();
          };
        });
      });
    }

    document.querySelectorAll("[data-adm-save-plan]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pId = btn.getAttribute("data-adm-save-plan");
        adm.plansConfig = adm.plansConfig || {};
        const cur = adm.plansConfig[pId] || {};
        const defP = PLAN_LIMITS[pId] || PLAN_LIMITS.Gratis;
        const title = document.querySelector(`[data-plan-field="${pId}:title"]`)?.value.trim() || cur.title || pId;
        const sub = document.querySelector(`[data-plan-field="${pId}:sub"]`)?.value.trim() ?? (cur.sub || "");
        const price = Math.max(0, Number(document.querySelector(`[data-plan-field="${pId}:price"]`)?.value ?? cur.price ?? 0));
        const tokens = Math.max(1000, Number(document.querySelector(`[data-plan-field="${pId}:tokens"]`)?.value ?? cur.tokens ?? defP.tokens ?? 12000));
        const ideas = Math.max(1, Number(document.querySelector(`[data-plan-field="${pId}:ideas"]`)?.value ?? cur.ideas ?? 8));
        const copys = Math.max(1, Number(document.querySelector(`[data-plan-field="${pId}:copys"]`)?.value ?? cur.copys ?? 4));
        const scripts = Math.max(1, Number(document.querySelector(`[data-plan-field="${pId}:scripts"]`)?.value ?? cur.scripts ?? 2));
        const networks = Math.max(1, Number(document.querySelector(`[data-plan-field="${pId}:networks"]`)?.value ?? cur.networks ?? defP.networks ?? 1));
        const rawFeat = document.querySelector(`[data-plan-field="${pId}:features"]`)?.value || "";
        const features = rawFeat.includes("\n")
          ? rawFeat.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
          : rawFeat.split(",").map((x) => x.trim()).filter(Boolean);
        adm.plansConfig[pId] = { ...cur, title, sub, price, tokens, ideas, copys, scripts, networks, features: features.length ? features : (cur.features || []), active: cur.active !== false };
        adm.planPrices = adm.planPrices || {};
        adm.planPrices[pId] = price;
        recordAdminActivity("Plan actualizado", `${title} ($${price}/mes · ${tokens.toLocaleString("es-EC")} tokens · ${ideas} ideas)`);
        saveState();
        if (isPhpBackendHost() && state.session?.email) {
          btn.disabled = true;
          try {
            await fetch("api/state.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: state.session.email, state })
            });
          } catch {} finally { btn.disabled = false; }
        }
        showToast(`Plan "${title}" guardado y actualizado`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-toggle-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pId = btn.getAttribute("data-adm-toggle-plan");
        if (!adm.plansConfig?.[pId]) return;
        adm.plansConfig[pId].active = adm.plansConfig[pId].active === false;
        recordAdminActivity("Visibilidad de plan", `${adm.plansConfig[pId].title || pId}: ${adm.plansConfig[pId].active ? "Activo" : "Oculto"}`);
        saveState();
        render();
      });
    });

    const newPlanBtn = document.getElementById("btn-adm-new-plan");
    if (newPlanBtn) {
      newPlanBtn.addEventListener("click", () => {
        openModal("Crear nuevo plan de suscripción", `
          <div style="display:flex;flex-direction:column;gap:10px">
            <label class="f">Nombre del plan<input type="text" id="npl-title" placeholder="Ej. Estudio VIP"></label>
            <label class="f">Precio mensual (USD)<input type="number" id="npl-price" value="15" min="0"></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="f">Tokens IA / mes<input type="number" id="npl-tokens" value="150000" min="1000" step="1000"></label>
              <label class="f">Máx. redes<input type="number" id="npl-networks" value="3" min="1" max="10"></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
              <label class="f">Ideas<input type="number" id="npl-ideas" value="60" min="1"></label>
              <label class="f">Copys<input type="number" id="npl-copys" value="30" min="1"></label>
              <label class="f">Guiones<input type="number" id="npl-scripts" value="12" min="1"></label>
            </div>
            <label class="f">Funcionalidades incluidas (una por línea)<textarea id="npl-feat" rows="4">150,000 tokens IA / mes
60 ideas · 30 copys · 12 guiones
Hasta 3 redes sociales
Exportar PDF y Excel</textarea></label>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="npl-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="npl-save">Crear plan</button>
            </div>
          </div>
        `, () => {
          document.getElementById("npl-cancel").onclick = closeModal;
          document.getElementById("npl-save").onclick = () => {
            const title = document.getElementById("npl-title").value.trim();
            if (!title) return showToast("Escribe un nombre para el plan");
            const id = title;
            const price = Math.max(0, Number(document.getElementById("npl-price").value || 0));
            const tokens = Math.max(1000, Number(document.getElementById("npl-tokens")?.value || 60000));
            const networks = Math.max(1, Number(document.getElementById("npl-networks")?.value || 2));
            const ideas = Math.max(1, Number(document.getElementById("npl-ideas").value || 20));
            const copys = Math.max(1, Number(document.getElementById("npl-copys").value || 10));
            const scripts = Math.max(1, Number(document.getElementById("npl-scripts").value || 5));
            const rawFeat = document.getElementById("npl-feat").value || "";
            const features = rawFeat.includes("\n")
              ? rawFeat.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
              : rawFeat.split(",").map((x) => x.trim()).filter(Boolean);
            adm.plansConfig = adm.plansConfig || {};
            adm.plansConfig[id] = { title, price, tokens, networks, ideas, copys, scripts, features, active: true, sub: "Plan creado por administración" };
            adm.planPrices[id] = price;
            recordAdminActivity("Plan creado", `${title} ($${price}/mes)`);
            saveState();
            closeModal();
            showToast(`Plan "${title}" creado`);
            render();
          };
        });
      });
    }

    const newPayBtn = document.getElementById("btn-adm-new-pay");
    if (newPayBtn) {
      newPayBtn.addEventListener("click", () => {
        openModal("Registrar comprobante manual", `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Emprendimiento
              <select id="np-biz">
                ${adm.accounts.map((a) => `<option value="${escapeHtml(a.businessName)}">${escapeHtml(a.businessName)}</option>`).join("")}
              </select>
            </label>
            <label class="f">Plan
              <select id="np-plan">
                ${Object.keys(adm.plansConfig || { Gratis: 1, "Básico": 1, Pro: 1, Premium: 1 }).map((pl) => `<option value="${escapeHtml(pl)}">${escapeHtml(displayPlanName(pl))} ($${getPlanPrice(pl)})</option>`).join("")}
              </select>
            </label>
            <label class="f">Método<select id="np-method"><option value="PayPhone (Tarjeta / App)">PayPhone (Tarjeta / App)</option></select></label>
            <label class="f">Estado<select id="np-status"><option value="Pagado">Pagado</option><option value="Pendiente">Pendiente</option></select></label>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="npay-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="npay-save">Guardar</button>
            </div>
          </div>
        `, () => {
          document.getElementById("npay-cancel").onclick = closeModal;
          document.getElementById("npay-save").onclick = () => {
            const businessName = document.getElementById("np-biz").value;
            const plan = document.getElementById("np-plan").value;
            const method = document.getElementById("np-method").value;
            const status = document.getElementById("np-status").value;
            const num = Math.floor(1100 + Math.random() * 899);
            adm.payments = adm.payments || [];
            adm.payments.unshift({
              id: "PAY-" + num,
              invoice: "FAC-" + new Date().getFullYear() + "-" + String(num).slice(-3),
              date: formatDateEs(),
              businessName,
              plan,
              amount: getPlanPrice(plan),
              method,
              status
            });
            const acc = adm.accounts.find((a) => a.businessName === businessName);
            if (acc && status === "Pagado") {
              acc.status = "Activo";
              acc.plan = plan;
              acc.renewalDate = ["Gratis", "Free", "Sin plan"].includes(plan) ? "—" : formatDateEs(new Date(Date.now() + 30 * 86400000));
            }
            recordAdminActivity("Comprobante registrado", `${businessName} · ${displayPlanName(plan)} (${status})`);
            saveState();
            closeModal();
            showToast(`Comprobante registrado para ${businessName}`);
            render();
          };
        });
      });
    }

    document.querySelectorAll("[data-adm-toggle-pay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = (adm.payments || []).find((p) => p.id === btn.getAttribute("data-adm-toggle-pay"));
        if (!pay) return;
        pay.status = pay.status === "Pagado" ? "Pendiente" : "Pagado";
        const acc = adm.accounts.find((a) => a.businessName === pay.businessName);
        if (acc && pay.status === "Pagado" && acc.status === "Pendiente de pago") acc.status = "Activo";
        saveState();
        showToast(`Comprobante ${pay.id}: ${pay.status}`);
        render();
      });
    });

    document.getElementById("btn-adm-save-pp")?.addEventListener("click", async () => {
      const saveBtn = document.getElementById("btn-adm-save-pp");
      const storeId = (document.getElementById("adm-pp-store")?.value || "").trim();
      const tokenInput = (document.getElementById("adm-pp-token")?.value || "").trim();
      const taxPct = Number(document.getElementById("adm-pp-tax")?.value || 0) || 0;
      const enabled = document.getElementById("adm-pp-enabled")?.checked !== false;
      const prevHasToken = !!(adm.payphoneConfig && adm.payphoneConfig.hasToken);
      const cleanConfig = {
        storeId,
        taxPct,
        enabled,
        hasToken: Boolean(tokenInput || prevHasToken)
      };
      adm.payphoneConfig = cleanConfig;

      if (isPhpBackendHost() && state.session?.email) {
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = "Guardando...";
        }
        try {
          const payloadState = {
            ...state,
            adminData: {
              ...adm,
              payphoneConfig: { ...cleanConfig, tokenInput }
            }
          };
          const res = await fetch("api/state.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: state.session.email, state: payloadState })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const tokenEl = document.getElementById("adm-pp-token");
          if (tokenEl) tokenEl.value = "";
          saveState();
          showToast(cleanConfig.hasToken && storeId ? "Pasarela PayPhone guardada y lista para producción" : "Configuración PayPhone guardada en servidor");
        } catch {
          saveState();
          showToast("No se pudo guardar en servidor; verifica tu conexión.");
        } finally {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = "Guardar pasarela";
          }
        }
      } else {
        saveState();
        showToast("Configuración PayPhone guardada en vista local");
      }
      render();
    });

    document.getElementById("btn-adm-test-pp")?.addEventListener("click", async () => {
      if (!isPhpBackendHost()) {
        showToast("En vista local PayPhone usa modo prueba; en planconect.com verifica el servidor.");
        return;
      }
      const testBtn = document.getElementById("btn-adm-test-pp");
      if (testBtn) {
        testBtn.disabled = true;
        testBtn.textContent = "Verificando...";
      }
      try {
        const res = await fetch("api/payphone.php?action=status");
        const data = await res.json();
        if (res.ok && data?.ok) {
          adm.payphoneConfig = {
            ...(adm.payphoneConfig || {}),
            enabled: data.enabled !== false,
            taxPct: typeof data.taxPct === "number" ? data.taxPct : (adm.payphoneConfig?.taxPct || 0),
            hasToken: !!data.configured || !!(adm.payphoneConfig && adm.payphoneConfig.hasToken)
          };
          saveState();
          showToast(data.configured
            ? `PayPhone activo en PRODUCCIÓN (${data.storeIdPreview || "StoreID listo"})`
            : "PayPhone conectado en modo PRUEBA (falta Token o StoreID)");
          render();
        } else {
          showToast(data?.error || "No se pudo verificar api/payphone.php");
        }
      } catch {
        showToast("Error de red al verificar api/payphone.php");
      } finally {
        if (testBtn) {
          testBtn.disabled = false;
          testBtn.textContent = "Verificar pasarela";
        }
      }
    });

    // Contenido y categorías
    const addCatBtn = document.getElementById("btn-adm-add-cat");
    if (addCatBtn) {
      addCatBtn.addEventListener("click", () => {
        const name = (document.getElementById("adm-cat-name")?.value || "").trim();
        const group = document.getElementById("adm-cat-group")?.value || "Belleza";
        const specialty = (document.getElementById("adm-cat-spec")?.value || "").trim() || "Servicios personalizados del rubro";
        if (!name) return showToast("Escribe el nombre de la categoría o especialidad");
        adm.categories = adm.categories || [];
        adm.categories.unshift({ id: "cat-" + Date.now(), name, group, specialty, active: true });
        recordAdminActivity("Categoría agregada", `${name} (${group})`);
        saveState();
        showToast(`Categoría "${name}" agregada`);
        render();
      });
    }

    document.querySelectorAll("[data-adm-toggle-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = (adm.categories || []).find((c) => c.id === btn.getAttribute("data-adm-toggle-cat"));
        if (!cat) return;
        cat.active = cat.active === false;
        recordAdminActivity("Categoría actualizada", `${cat.name}: ${cat.active ? "Activa" : "Oculta"}`);
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-adm-del-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-adm-del-cat");
        adm.categories = (adm.categories || []).filter((c) => c.id !== id);
        saveState();
        showToast("Categoría eliminada");
        render();
      });
    });

    const addPilBtn = document.getElementById("btn-adm-add-pillar");
    if (addPilBtn) {
      addPilBtn.addEventListener("click", () => {
        const name = (document.getElementById("adm-pil-name")?.value || "").trim();
        const desc = (document.getElementById("adm-pil-desc")?.value || "").trim() || "Enfoque estratégico de contenido";
        if (!name) return showToast("Escribe el nombre del pilar de contenido");
        adm.contentPillars = adm.contentPillars || [];
        adm.contentPillars.push({ id: "pil-" + Date.now(), name, desc, active: true });
        recordAdminActivity("Pilar de contenido agregado", name);
        saveState();
        showToast(`Pilar "${name}" agregado`);
        render();
      });
    }

    document.querySelectorAll("[data-adm-toggle-pillar]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pil = (adm.contentPillars || []).find((p) => p.id === btn.getAttribute("data-adm-toggle-pillar"));
        if (!pil) return;
        pil.active = pil.active === false;
        saveState();
        render();
      });
    });

    const addTrendBtn = document.getElementById("btn-adm-add-trend");
    if (addTrendBtn) {
      addTrendBtn.addEventListener("click", () => {
        const niche = document.getElementById("tr-niche")?.value || "Todos";
        const tag = (document.getElementById("tr-tag")?.value || "").trim() || "Audio viral · 15 s";
        const title = (document.getElementById("tr-title")?.value || "").trim();
        const action = (document.getElementById("tr-action")?.value || "").trim() || "Graba un plano detalle de 3–10 s y cierra con llamado a WhatsApp.";
        if (!title) return showToast("Escribe la idea o plantilla de contenido");
        adm.seedTrends = adm.seedTrends || [];
        adm.seedTrends.unshift({ id: "tr-" + Date.now(), niche, tag, title, action, active: true });
        recordAdminActivity("Plantilla/idea publicada", `${niche}: ${title}`);
        saveState();
        showToast("Plantilla publicada para las usuarias");
        render();
      });
    }

    document.querySelectorAll("[data-adm-toggle-trend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tr = (adm.seedTrends || []).find((t) => t.id === btn.getAttribute("data-adm-toggle-trend"));
        if (!tr) return;
        tr.active = tr.active === false;
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-adm-del-trend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-adm-del-trend");
        adm.seedTrends = (adm.seedTrends || []).filter((t) => t.id !== id);
        saveState();
        showToast("Plantilla eliminada");
        render();
      });
    });

    // Control de IA
    const killBtn = document.getElementById("btn-adm-kill-switch");
    if (killBtn) {
      killBtn.addEventListener("click", () => {
        adm.aiControl = adm.aiControl || { killSwitch: false, monthlyBudgetUsd: 18, apiSpendMonthUsd: 0, systemInstructions: "", weeklyComparison: [] };
        adm.aiControl.killSwitch = !adm.aiControl.killSwitch;
        recordAdminActivity("Estado de IA modificado", adm.aiControl.killSwitch ? "IA pausada globalmente" : "IA activada globalmente");
        saveState();
        showToast(adm.aiControl.killSwitch ? "🛑 IA pausada globalmente" : "🟢 Motor IA activo");
        render();
      });
    }

    const saveAiCfgBtn = document.getElementById("btn-adm-save-ai-cfg");
    if (saveAiCfgBtn) {
      saveAiCfgBtn.addEventListener("click", () => {
        adm.aiControl = adm.aiControl || {};
        adm.aiControl.systemInstructions = (document.getElementById("adm-ai-sys-prompt")?.value || "").trim();
        adm.aiControl.monthlyBudgetUsd = Math.max(1, Number(document.getElementById("adm-ai-budget")?.value || 18));
        recordAdminActivity("Instrucciones IA actualizadas", "Directrices generales sincronizadas con Gemini");
        saveState();
        showToast("Instrucciones generales de IA guardadas");
        render();
      });
    }

    const saveAiLimBtn = document.getElementById("btn-adm-save-ai-limits");
    if (saveAiLimBtn) {
      saveAiLimBtn.addEventListener("click", () => {
        adm.plansConfig = adm.plansConfig || {};
        Object.keys(adm.plansConfig).forEach((pId) => {
          const defP = PLAN_LIMITS[pId] || PLAN_LIMITS.Gratis;
          const tokens = Number(document.querySelector(`[data-ai-lim="${pId}:tokens"]`)?.value ?? adm.plansConfig[pId].tokens ?? defP.tokens ?? 12000);
          const ideas = Number(document.querySelector(`[data-ai-lim="${pId}:ideas"]`)?.value ?? adm.plansConfig[pId].ideas);
          const copys = Number(document.querySelector(`[data-ai-lim="${pId}:copys"]`)?.value ?? adm.plansConfig[pId].copys);
          const scripts = Number(document.querySelector(`[data-ai-lim="${pId}:scripts"]`)?.value ?? adm.plansConfig[pId].scripts);
          adm.plansConfig[pId].tokens = Math.max(1000, tokens);
          adm.plansConfig[pId].ideas = Math.max(1, ideas);
          adm.plansConfig[pId].copys = Math.max(1, copys);
          adm.plansConfig[pId].scripts = Math.max(1, scripts);
        });
        recordAdminActivity("Límites de generación IA actualizados", "Cuotas mensuales por plan actualizadas");
        saveState();
        showToast("Límites de IA aplicados a los planes");
        render();
      });
    }

    document.querySelectorAll("[data-adm-limit-ai]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const acc = adm.accounts.find((a) => a.id === btn.getAttribute("data-adm-limit-ai"));
        if (!acc) return;
        acc.aiLimited = !acc.aiLimited;
        recordAdminActivity("Control IA por cuenta", `${acc.businessName}: ${acc.aiLimited ? "Limitado" : "Habilitado"}`);
        saveState();
        showToast(acc.aiLimited ? `IA limitada para ${acc.businessName}` : `IA reactivada para ${acc.businessName}`);
        render();
      });
    });

    const clearAiErrBtn = document.getElementById("btn-adm-clear-ai-err");
    if (clearAiErrBtn) {
      clearAiErrBtn.addEventListener("click", () => {
        adm.aiErrorLogs = [];
        saveState();
        showToast("Bitácora de errores IA limpiada");
        render();
      });
    }

    // Soporte
    document.getElementById("btn-adm-export-val")?.addEventListener("click", () => {
      const valRows = adm.validationFeedback || [];
      if (!valRows.length) return showToast("Aún no hay encuestas registradas");
      downloadExcelXlsx({
        filename: "encuestas_validacion_planconect.xlsx",
        sheetName: "Validación",
        title: "PlanConect · Encuestas de Validación",
        subtitle: `Total registradas: ${valRows.length}`,
        headers: ["ID", "Negocio", "Especialidad", "Utilidad (/5)", "Facilidad (/5)", "Comentario", "Fecha"],
        rows: valRows.map((v) => [v.id, v.businessName, v.type, Number(v.utility || 0), Number(v.ease || 0), v.comment || "", v.date || ""]),
        colWidths: [12, 26, 22, 14, 14, 42, 16],
        centeredCols: [0, 3, 4, 6]
      });
      showToast("Encuestas exportadas en Excel (.xlsx)");
    });

    document.querySelectorAll("[data-adm-ticket-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const tk = (adm.supportTickets || []).find((t) => t.id === sel.getAttribute("data-adm-ticket-status"));
        if (!tk) return;
        tk.status = sel.value;
        recordAdminActivity("Ticket actualizado", `${tk.id} → ${tk.status}`);
        saveState();
        showToast(`Ticket ${tk.id}: ${tk.status}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-reply-ticket]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-adm-reply-ticket");
        const tk = (adm.supportTickets || []).find((t) => t.id === id);
        if (!tk) return;
        const reply = (document.getElementById(`tck-reply-${id}`)?.value || "").trim();
        if (!reply) return showToast("Escribe una respuesta antes de enviar");
        tk.reply = reply;
        tk.status = "Resuelto";
        recordAdminActivity("Respuesta de soporte", `${tk.id} (${tk.businessName})`);
        saveState();
        showToast(`Respuesta enviada a ${tk.owner}`);
        render();
      });
    });

    const newTicketBtn = document.getElementById("btn-adm-new-ticket");
    if (newTicketBtn) {
      newTicketBtn.addEventListener("click", () => {
        openModal("Registrar consulta o reporte de soporte", `
          <div style="display:flex;flex-direction:column;gap:10px">
            <label class="f">Tipo de solicitud
              <select id="nt-cat">
                <option value="Consulta">Consulta</option>
                <option value="Error">Error</option>
                <option value="Solicitud de ayuda">Solicitud de ayuda</option>
                <option value="Sugerencia">Sugerencia</option>
              </select>
            </label>
            <label class="f">Emprendimiento<input type="text" id="nt-biz" placeholder="Ej. Salón Brisa"></label>
            <label class="f">Usuaria<input type="text" id="nt-owner" placeholder="Ej. Camila Mendoza"></label>
            <label class="f">Asunto<input type="text" id="nt-subj" placeholder="Resumen breve"></label>
            <label class="f">Detalle<textarea id="nt-msg" rows="3" placeholder="Describe la consulta o reporte..."></textarea></label>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="nt-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="nt-save">Guardar solicitud</button>
            </div>
          </div>
        `, () => {
          document.getElementById("nt-cancel").onclick = closeModal;
          document.getElementById("nt-save").onclick = () => {
            const subject = document.getElementById("nt-subj").value.trim();
            if (!subject) return showToast("Escribe un asunto");
            adm.supportTickets = adm.supportTickets || [];
            adm.supportTickets.unshift({
              id: "TCK-" + Math.floor(300 + Math.random() * 699),
              category: document.getElementById("nt-cat").value,
              businessName: document.getElementById("nt-biz").value.trim() || "Emprendimiento",
              owner: document.getElementById("nt-owner").value.trim() || "Usuaria",
              subject,
              message: document.getElementById("nt-msg").value.trim() || subject,
              date: formatDateEs(),
              status: "Abierto",
              reply: ""
            });
            saveState();
            closeModal();
            showToast("Solicitud registrada");
            render();
          };
        });
      });
    }

    // Seguridad y privacidad
    document.querySelectorAll("[data-sec-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminSecSubTab = btn.getAttribute("data-sec-subtab") || "plataforma";
        saveState();
        render();
      });
    });

    const savePlatBtn = document.getElementById("btn-adm-save-platform");
    if (savePlatBtn) {
      savePlatBtn.addEventListener("click", async () => {
        adm.platformInfo = {
          name: document.getElementById("adm-pf-name")?.value.trim() || "PlanConect",
          tagline: document.getElementById("adm-pf-tagline")?.value.trim() || "",
          cityScope: document.getElementById("adm-pf-city")?.value.trim() || "Ecuador",
          contactEmail: document.getElementById("adm-int-from")?.value.trim() || "soporte@planconect.com"
        };
        adm.integrations = {
          ...(adm.integrations || {}),
          googleClientId: document.getElementById("adm-int-gclient")?.value.trim() || "",
          fromEmail: document.getElementById("adm-int-from")?.value.trim() || "soporte@planconect.com"
        };
        recordAdminActivity("Configuración general guardada", `${adm.platformInfo.name} · ${adm.platformInfo.cityScope}`);
        saveState();
        if (isPhpBackendHost() && state.session?.email) {
          savePlatBtn.disabled = true;
          try {
            await fetch("api/state.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: state.session.email, state })
            });
          } catch {} finally {
            savePlatBtn.disabled = false;
          }
        }
        showToast("Datos generales guardados");
        render();
      });
    }

    document.getElementById("adm-smtp-port")?.addEventListener("change", (ev) => {
      const p = Number(ev.target.value);
      const secEl = document.getElementById("adm-smtp-secure");
      if (secEl && p === 465) secEl.value = "ssl";
      if (secEl && p === 587) secEl.value = "tls";
    });

    document.getElementById("btn-adm-save-smtp")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-adm-save-smtp");
      const host = (document.getElementById("adm-smtp-host")?.value || "").trim() || "smtp.hostinger.com";
      const port = Math.min(65535, Math.max(1, Number(document.getElementById("adm-smtp-port")?.value) || 465));
      const secure = document.getElementById("adm-smtp-secure")?.value || (port === 587 ? "tls" : "ssl");
      const user = (document.getElementById("adm-smtp-user")?.value || "").trim();
      const passInput = (document.getElementById("adm-smtp-pass")?.value || "").trim();
      const fromEmail = (document.getElementById("adm-smtp-from")?.value || "").trim() || user || adm.integrations?.fromEmail || "no-reply@planconect.com";
      const enabled = document.getElementById("adm-smtp-enabled")?.checked !== false;

      const cleanSmtp = {
        host,
        port,
        secure,
        user,
        fromEmail,
        fromName: "PlanConect",
        enabled,
        hasPassword: Boolean(passInput || adm.smtpConfig?.hasPassword)
      };
      adm.smtpConfig = cleanSmtp;
      adm.integrations = {
        ...(adm.integrations || {}),
        fromEmail: (document.getElementById("adm-int-from")?.value || "").trim() || fromEmail,
        emailjsServiceId: (document.getElementById("adm-int-ejs-svc")?.value || "").trim(),
        emailjsTemplateId: (document.getElementById("adm-int-ejs-tpl")?.value || "").trim(),
        emailjsPublicKey: (document.getElementById("adm-int-ejs-pub")?.value || "").trim()
      };
      recordAdminActivity("Correo SMTP / EmailJS actualizado", `${host}:${port} · ${user || "sin usuario SMTP"}`);

      if (isPhpBackendHost() && state.session?.email) {
        if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
        try {
          const payloadState = {
            ...state,
            adminData: {
              ...adm,
              smtpConfig: { ...cleanSmtp, passInput }
            }
          };
          const res = await fetch("api/state.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: state.session.email, state: payloadState })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const passEl = document.getElementById("adm-smtp-pass");
          if (passEl) passEl.value = "";
          saveState();
          showToast(cleanSmtp.hasPassword && user ? "Correo SMTP guardado y listo para enviar" : "Configuración de correo guardada");
        } catch {
          saveState();
          showToast("No se pudo guardar en servidor; verifica conexión.");
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = "Guardar correo SMTP / EmailJS"; }
        }
      } else {
        saveState();
        showToast("Configuración de correo guardada en vista local");
      }
      render();
    });

    document.getElementById("btn-adm-test-smtp")?.addEventListener("click", async () => {
      if (!isPhpBackendHost()) {
        showToast("La prueba de correo funciona en planconect.com (PHP).");
        return;
      }
      const targetEmail = (document.getElementById("adm-smtp-test-email")?.value || state.session?.email || "").trim();
      if (!targetEmail || !targetEmail.includes("@")) {
        showToast("Escribe un correo de destino válido para probar.");
        return;
      }
      const btn = document.getElementById("btn-adm-test-smtp");
      if (btn) { btn.disabled = true; btn.textContent = "Enviando..."; }
      try {
        const res = await fetch("api/send-verification.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "test",
            adminEmail: state.session?.email || "",
            email: targetEmail,
            name: state.session?.userName || "Administradora PlanConect",
            fromEmail: (document.getElementById("adm-smtp-from")?.value || adm.smtpConfig?.fromEmail || "").trim()
          })
        });
        const data = await res.json();
        if (res.ok && data?.sent) {
          showToast(data.provider === "smtp"
            ? `Correo SMTP real enviado a ${targetEmail} (revisa Bandeja de entrada)`
            : `Correo enviado por PHP mail() a ${targetEmail} (recomendado activar SMTP propio)`);
        } else {
          showToast(data?.error || data?.smtpError || "No se pudo enviar el correo de prueba");
        }
      } catch {
        showToast("Error de red al conectar con api/send-verification.php");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Enviar correo de prueba"; }
      }
    });

    document.getElementById("btn-adm-save-wa")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-adm-save-wa");
      const phoneId = (document.getElementById("adm-wa-phone-id")?.value || "").trim();
      const wabaId = (document.getElementById("adm-wa-waba-id")?.value || "").trim();
      const tokenInput = (document.getElementById("adm-wa-token")?.value || "").trim();
      const cronSecretInput = (document.getElementById("adm-wa-cron-secret")?.value || "").trim();
      const templateName = (document.getElementById("adm-wa-tpl")?.value || "").trim() || "recordatorio_publicacion";
      const templateLang = document.getElementById("adm-wa-lang")?.value || "es";
      const enabled = document.getElementById("adm-wa-enabled")?.checked !== false;
      const cleanWa = {
        phoneId,
        wabaId,
        templateName,
        templateLang,
        enabled,
        hasToken: Boolean(tokenInput || adm.whatsappConfig?.hasToken),
        hasCronSecret: Boolean(cronSecretInput || adm.whatsappConfig?.hasCronSecret || isPhpBackendHost())
      };
      adm.whatsappConfig = cleanWa;

      if (isPhpBackendHost() && state.session?.email) {
        if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
        try {
          const payloadState = {
            ...state,
            adminData: {
              ...adm,
              whatsappConfig: { ...cleanWa, tokenInput, cronSecretInput }
            }
          };
          const res = await fetch("api/state.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: state.session.email, state: payloadState })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const tokEl = document.getElementById("adm-wa-token");
          const crEl = document.getElementById("adm-wa-cron-secret");
          if (tokEl) tokEl.value = "";
          if (crEl) crEl.value = "";
          saveState();
          showToast(cleanWa.hasToken && phoneId ? "WhatsApp Cloud API guardado y activo" : "Configuración de WhatsApp guardada");
        } catch {
          saveState();
          showToast("No se pudo guardar en servidor; verifica conexión.");
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = "Guardar WhatsApp API"; }
        }
      } else {
        saveState();
        showToast("Configuración de WhatsApp guardada en vista local");
      }
      render();
    });

    document.getElementById("btn-adm-test-wa")?.addEventListener("click", async () => {
      if (!isPhpBackendHost()) {
        showToast("La prueba de WhatsApp API funciona en planconect.com (PHP).");
        return;
      }
      const phone = (document.getElementById("adm-wa-test-phone")?.value || "").trim();
      const btn = document.getElementById("btn-adm-test-wa");
      if (btn) { btn.disabled = true; btn.textContent = "Enviando..."; }
      try {
        const res = await fetch("api/whatsapp.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send_test",
            email: state.session?.email || "",
            phone,
            businessName: "PlanConect"
          })
        });
        const data = await res.json();
        const box = document.getElementById("adm-wa-test-result");
        const d = data?.diag || null;
        const diagHtml = d ? `
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border);font-size:12px">
            ${d.sameAsSender ? `<div style="color:#b42318;font-weight:700">⚠️ Atención: el número destino (${escapeHtml(data?.phoneE164 || "")}) es exactamente el MISMO número emisor de Meta (${escapeHtml(d.senderDisplay)}). Prueba enviando a otro celular distinto.</div>` : ""}
            <div><b>Emisor en Meta:</b> ${escapeHtml(d.senderDisplay || d.phoneError || "Sin dato")} · <b>Estado:</b> ${escapeHtml(d.phoneStatus || "—")} · <b>Modo:</b> ${escapeHtml(d.accountMode || "—")} · <b>Nombre verificado:</b> ${escapeHtml(d.verifiedName || "—")} (${escapeHtml(d.nameStatus || "—")})</div>
            ${(d.wabaReview || d.bizVerified) ? `<div><b>Cuenta WABA:</b> Revisión ${escapeHtml(d.wabaReview || "—")} · Verificación negocio: ${escapeHtml(d.bizVerified || "—")} · Moneda: ${escapeHtml(d.wabaCurrency || "—")}</div>` : ""}
            ${Array.isArray(d.templates) && d.templates.length ? `<div><b>Plantillas en Meta:</b> ${d.templates.map((t) => `${escapeHtml(t.name)} [${escapeHtml(t.language)}: ${escapeHtml(t.status)}]`).join(" · ")}</div>` : ""}
            ${Array.isArray(d.webhookLogs) && d.webhookLogs.length ? `<div style="margin-top:4px"><b>Últimos eventos Webhook Meta:</b> ${d.webhookLogs.slice(0, 3).map((l) => `${escapeHtml(l.time)} → +${escapeHtml(l.recipient)} [<b>${escapeHtml(l.status)}</b>${l.errorCode ? ` #${escapeHtml(String(l.errorCode))} ${escapeHtml(l.errorTitle || "")} ${escapeHtml(l.errorDetails || "")}` : ""}]`).join(" | ")}</div>` : ""}
          </div>` : "";
        if (res.ok && data?.ok) {
          const msg = data.mode === "live"
            ? `✅ Meta aceptó el envío hacia ${data.phoneE164} (ID: ${data.messageId || "ok"}).`
            : `Modo prueba OK (${data.phoneE164}): "${data.previewText}"`;
          if (box) {
            box.style.display = "block";
            box.innerHTML = `<div>${escapeHtml(msg)}</div>${diagHtml}`;
          }
          showToast(data.mode === "live" ? `WhatsApp real enviado a ${data.phoneE164}` : msg);
        } else {
          const errMsg = `❌ Meta rechazó el envío${data?.phoneE164 ? " a " + data.phoneE164 : ""}: ${data?.error || "Error desconocido"}`;
          if (box) {
            box.style.display = "block";
            box.innerHTML = `<div>${escapeHtml(errMsg)}</div>${diagHtml}`;
          }
          showToast(data?.error || "No se pudo enviar prueba de WhatsApp");
        }
      } catch {
        showToast("Error de red al conectar con api/whatsapp.php");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Enviar prueba"; }
      }
    });

    document.getElementById("btn-adm-wa-webhook-logs")?.addEventListener("click", async () => {
      if (!isPhpBackendHost() || !state.session?.email) {
        showToast("Disponible en planconect.com (PHP).");
        return;
      }
      const box = document.getElementById("adm-wa-test-result");
      const btn = document.getElementById("btn-adm-wa-webhook-logs");
      if (btn) { btn.disabled = true; btn.textContent = "Consultando..."; }
      try {
        const res = await fetch(`api/whatsapp.php?action=webhook_logs&email=${encodeURIComponent(state.session.email)}`);
        const data = await res.json();
        const logs = Array.isArray(data?.logs) ? data.logs : [];
        if (box) {
          box.style.display = "block";
          box.innerHTML = logs.length
            ? `<b>Últimas respuestas reales de entrega desde Meta (Webhook):</b>` + logs.slice(0, 6).map((l) =>
                `<div style="margin-top:4px">• ${escapeHtml(l.time)} → <b>+${escapeHtml(l.recipient)}</b> · Estado: <b>${escapeHtml(l.status)}</b>${l.errorCode ? ` · <span style="color:#b42318">Error #${escapeHtml(String(l.errorCode))}: ${escapeHtml(l.errorTitle || "")} ${escapeHtml(l.errorDetails || "")}</span>` : ""}</div>`
              ).join("")
            : `Aún no han llegado eventos de Meta al Webhook. Configura en Meta Developers → WhatsApp → Configuración el Webhook <code>https://planconect.com/api/whatsapp.php</code> con tu Clave Cron y suscribe <b>messages</b>.`;
        }
      } catch {
        showToast("No se pudo consultar webhook_logs");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Ver entrega real (Webhook)"; }
      }
    });

    document.getElementById("btn-adm-run-wa-cron")?.addEventListener("click", async () => {
      if (!isPhpBackendHost() || !state.session?.email) {
        showToast("Esta acción requiere planconect.com (PHP/MySQL).");
        return;
      }
      const btn = document.getElementById("btn-adm-run-wa-cron");
      if (btn) { btn.disabled = true; btn.textContent = "Procesando..."; }
      try {
        const res = await fetch(`api/whatsapp.php?action=run_cron&email=${encodeURIComponent(state.session.email)}`);
        const data = await res.json();
        if (res.ok && data?.ok) {
          showToast(data.mode === "live"
            ? `Envíos procesados: ${data.sent} enviados, ${data.failed} fallidos, ${data.remaining} pendientes`
            : `${data.remaining} recordatorio(s) en cola (faltan credenciales Meta API para enviarlos)`);
        } else {
          showToast(data?.error || "No se pudo ejecutar la cola");
        }
      } catch {
        showToast("Error de red al ejecutar cola de WhatsApp");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Ejecutar envíos pendientes ahora"; }
      }
    });

    document.getElementById("btn-adm-save-ig")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-adm-save-ig");
      const appId = (document.getElementById("adm-ig-app-id")?.value || "").trim();
      const configId = (document.getElementById("adm-ig-config-id")?.value || "").trim();
      const secretInput = (document.getElementById("adm-ig-app-secret")?.value || "").trim();
      const enabled = document.getElementById("adm-ig-enabled")?.checked !== false;
      const cleanIg = {
        appId,
        configId,
        enabled,
        hasSecret: Boolean(secretInput || adm.instagramConfig?.hasSecret)
      };
      adm.instagramConfig = cleanIg;

      if (isPhpBackendHost() && state.session?.email) {
        if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
        try {
          const payloadState = {
            ...state,
            adminData: {
              ...adm,
              instagramConfig: { ...cleanIg, secretInput }
            }
          };
          const res = await fetch("api/state.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: state.session.email, state: payloadState })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const secEl = document.getElementById("adm-ig-app-secret");
          if (secEl) secEl.value = "";
          saveState();
          showToast(cleanIg.hasSecret && appId ? "Instagram API guardada y lista" : "Configuración de Instagram guardada");
        } catch {
          saveState();
          showToast("No se pudo guardar en servidor; verifica conexión.");
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = "Guardar Instagram API"; }
        }
      } else {
        saveState();
        showToast("Configuración de Instagram guardada en vista local");
      }
      render();
    });

    document.getElementById("btn-adm-test-ig")?.addEventListener("click", async () => {
      if (!isPhpBackendHost()) {
        showToast("Disponible en línea en planconect.com.");
        return;
      }
      try {
        const res = await fetch(`api/instagram.php?action=status&email=${encodeURIComponent(state.session?.email || "")}`);
        const data = await res.json();
        if (res.ok && data?.ok) {
          showToast(data.configured
            ? `Instagram OAuth listo (${data.appIdPreview}) · ${data.totalScheduled || 0} en cola`
            : "Faltan Instagram App ID y App Secret para habilitar OAuth");
        } else {
          showToast(data?.error || "Error al verificar api/instagram.php");
        }
      } catch {
        showToast("Error de red al verificar Instagram API");
      }
    });

    document.getElementById("btn-adm-run-ig-cron")?.addEventListener("click", async () => {
      if (!isPhpBackendHost() || !state.session?.email) {
        showToast("Esta acción requiere planconect.com (PHP/MySQL).");
        return;
      }
      const btn = document.getElementById("btn-adm-run-ig-cron");
      if (btn) { btn.disabled = true; btn.textContent = "Publicando..."; }
      try {
        const res = await fetch(`api/instagram.php?action=run_cron&email=${encodeURIComponent(state.session.email)}`);
        const data = await res.json();
        if (res.ok && data?.ok) {
          showToast(`Instagram Cron: ${data.published} publicadas, ${data.failed} fallidas, ${data.remaining} pendientes`);
        } else {
          showToast(data?.error || "No se pudo ejecutar la cola de Instagram");
        }
      } catch {
        showToast("Error de red al ejecutar cola de Instagram");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Publicar pendientes ahora"; }
      }
    });

    const addAdmBtn = document.getElementById("btn-adm-add-admin");
    if (addAdmBtn) {
      addAdmBtn.addEventListener("click", () => {
        const email = (document.getElementById("adm-new-admin-email")?.value || "").trim().toLowerCase();
        if (!email || !email.includes("@")) return showToast("Ingresa un correo válido");
        adm.adminEmails = Array.from(new Set([...(adm.adminEmails || ADMIN_EMAILS), email]));
        recordAdminActivity("Permiso de administrador otorgado", email);
        saveState();
        showToast(`${email} autorizado como administrador`);
        render();
      });
    }

    document.querySelectorAll("[data-adm-del-admin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const em = btn.getAttribute("data-adm-del-admin");
        adm.adminEmails = (adm.adminEmails || []).filter((x) => x !== em);
        recordAdminActivity("Permiso de administrador revocado", em);
        saveState();
        render();
      });
    });

    const secCodeChk = document.getElementById("sec-req-code");
    if (secCodeChk) {
      secCodeChk.addEventListener("change", () => {
        adm.securityPolicy = adm.securityPolicy || {};
        adm.securityPolicy.requireEmailCode = secCodeChk.checked;
        secCodeChk.closest(".opt")?.classList.toggle("on", secCodeChk.checked);
        recordAdminActivity("Política de acceso actualizada", `Verificación por correo: ${secCodeChk.checked ? "Activa" : "Opcional"}`);
        saveState();
      });
    }

    const secPassChk = document.getElementById("sec-hide-pass");
    if (secPassChk) {
      secPassChk.addEventListener("change", () => {
        adm.securityPolicy = adm.securityPolicy || {};
        adm.securityPolicy.privacyHidePasswords = secPassChk.checked;
        secPassChk.closest(".opt")?.classList.toggle("on", secPassChk.checked);
        saveState();
      });
    }

    const checkDbBtn = document.getElementById("btn-adm-check-db");
    if (checkDbBtn) {
      checkDbBtn.addEventListener("click", async () => {
        const status = await checkDbHealth(true);
        showToast(status.detail || "Estado verificado");
      });
    }

    const syncDbBtn = document.getElementById("btn-adm-sync-db");
    if (syncDbBtn) {
      syncDbBtn.addEventListener("click", async () => {
        recordAdminActivity("Sincronización manual MySQL", "Respaldo de configuración administrativa");
        saveState();
        const ok = await hydrateAccountFromBackend(state.session.email);
        showToast(ok ? "Sincronizado con MySQL" : "Guardado local (BD aún no conectada aquí)");
      });
    }

    const backupBtn = document.getElementById("btn-adm-backup-json");
    if (backupBtn) {
      backupBtn.addEventListener("click", () => {
        const backup = {
          exportedAt: new Date().toISOString(),
          platformInfo: adm.platformInfo,
          plansConfig: adm.plansConfig,
          categories: adm.categories,
          contentPillars: adm.contentPillars,
          seedTrends: adm.seedTrends,
          accountsSummary: (adm.accounts || []).map((a) => ({ businessName: a.businessName, owner: a.owner, email: a.email, type: a.type, plan: a.plan, status: a.status, registeredAt: a.registeredAt })),
          aiControl: adm.aiControl,
          supportTickets: adm.supportTickets
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "respaldo_admin_planconect.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        recordAdminActivity("Respaldo descargado", "respaldo_admin_planconect.json");
        saveState();
        showToast("Respaldo completo (.json) descargado");
      });
    }

    const exportBtn = document.getElementById("btn-adm-export");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const rows = (adm.accounts || []).map((a) => [a.owner, a.email, a.businessName, a.type, a.registeredAt || "—", displayPlanName(a.plan), a.status, Number(a.scriptsCount || 0)]);
        downloadExcelXlsx({
          filename: "resumen_plataforma_planconect.xlsx",
          sheetName: "Resumen Admin",
          title: "PlanConect | ADMIN · Resumen de Plataforma",
          subtitle: `Cuentas registradas: ${rows.length}`,
          headers: ["Usuaria", "Correo", "Emprendimiento", "Tipo", "Registro", "Plan", "Estado", "Guiones IA"],
          rows,
          colWidths: [22, 28, 26, 20, 14, 15, 16, 12],
          centeredCols: [4, 5, 6, 7],
          statusCol: 6
        });
        showToast("Resumen de plataforma (.xlsx) descargado");
      });
    }
  }

  // Close account popover when clicking outside
  document.addEventListener("click", (e) => {
    if (state.ui.accountMenuOpen && !e.target.closest(".biz-account-wrap")) {
      state.ui.accountMenuOpen = false;
      render();
    }
  });

  function handleExternalReturnUrls() {
    const params = new URLSearchParams(window.location.search);
    const verLoginTok = params.get("verified_login");
    if (verLoginTok) {
      try {
        window.history.replaceState({}, document.title, window.location.pathname + "#panel");
      } catch {}
      return { type: "verified_login", token: verLoginTok };
    }
    const verErr = params.get("verify_error");
    if (verErr) {
      currentRoute = state.session?.pendingVerification ? "verificar-correo" : "login";
      try {
        window.history.replaceState({}, document.title, window.location.pathname + "#" + currentRoute);
      } catch {}
      return { type: "verify_error", reason: verErr };
    }
    const igStatus = params.get("ig");
    if (igStatus) {
      const igUser = params.get("username") || "";
      const igReason = params.get("reason") || "";
      state.ui.igNotice = igStatus === "connected"
        ? { status: "connected", username: igUser }
        : { status: "error", reason: igReason };
      if (state.session?.loggedIn) currentRoute = "generador";
      saveState();
      try {
        window.history.replaceState({}, document.title, window.location.pathname + "#generador");
      } catch {}
      return { type: "ig", notice: state.ui.igNotice };
    }

    const ppStatus = params.get("payphone");
    if (!ppStatus) return null;
    const planParam = params.get("plan") || "";
    const txParam = params.get("tx") || "";
    const reasonParam = params.get("reason") || "";
    const renewalParam = params.get("renewal") || "";
    const daysLeftParam = params.get("daysLeft");

    if (ppStatus === "approved") {
      if (planParam) {
        state.subscription = planParam;
        const mainAcc = (state.adminData?.accounts || []).find(
          (a) => a.isMainDemo || a.businessName === state.business?.name
        );
        if (mainAcc) {
          mainAcc.plan = planParam;
          if (renewalParam) mainAcc.renewalDate = renewalParam;
        }
      }
      delete state.pendingExpiredNotice;
      const renDate = renewalParam || formatDateEs(new Date(Date.now() + 30 * 86400000));
      const dLeft = daysLeftParam !== null && daysLeftParam !== "" ? Number(daysLeftParam) : 30;
      state.session = state.session || {};
      state.session.subscriptionMeta = {
        plan: planParam || state.subscription || "Pro",
        renewalDate: renDate,
        daysLeft: dLeft,
        expiringSoon: dLeft >= 0 && dLeft <= 5,
        expiredNotice: ""
      };
      state.ui.payphoneNotice = {
        status: "approved",
        plan: planParam || state.subscription || "Pro",
        tx: txParam
      };
    } else if (ppStatus === "cancelled") {
      state.ui.payphoneNotice = {
        status: "cancelled",
        reason: "Cancelaste el pago en PayPhone antes de completarlo."
      };
    } else {
      state.ui.payphoneNotice = {
        status: "rejected",
        reason: reasonParam || "El pago no fue aprobado por PayPhone."
      };
    }
    currentRoute = state.session?.loggedIn ? "planes" : "bienvenida";
    saveState();
    try {
      const cleanUrl = window.location.pathname + (window.location.hash || "#planes");
      window.history.replaceState({}, document.title, cleanUrl);
    } catch {}
    return state.ui.payphoneNotice;
  }

  // Boot
  const bootExtNotice = handleExternalReturnUrls();
  const bootPayphoneNotice = (bootExtNotice?.type === "ig" || bootExtNotice?.type === "verified_login" || bootExtNotice?.type === "verify_error") ? null : bootExtNotice;
  render();
  if (bootExtNotice?.type === "verify_error") {
    showToast("El enlace de verificación expiró o ya fue usado. Solicita uno nuevo.");
  } else if (bootExtNotice?.type === "ig") {
    if (bootExtNotice.notice.status === "connected") {
      showToast(`Instagram @${bootExtNotice.notice.username || ""} conectado correctamente`);
    } else {
      showToast(bootExtNotice.notice.reason || "No se pudo conectar Instagram");
    }
  } else if (bootPayphoneNotice?.status === "approved") {
    showToast(`Pago aprobado en PayPhone: plan ${displayPlanName(bootPayphoneNotice.plan)}`);
  }

  const finishBootEmailLogin = async () => {
    if (bootExtNotice?.type !== "verified_login" || !bootExtNotice.token || !isPhpBackendHost()) return;
    try {
      const res = await fetch("api/auth.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete_email_login", token: bootExtNotice.token })
      });
      const data = await res.json();
      if (data && data.ok && data.user) {
        await completeVerifiedSession(data.user);
      } else {
        showToast(data?.error || "El enlace de verificación ya expiró; inicia sesión");
        navigate("login");
      }
    } catch {
      showToast("No se pudo completar la verificación automática");
      navigate("login");
    }
  };

  Promise.resolve(finishBootEmailLogin())
    .then(() => hydrateFromServerIfEmpty())
    .then(() => {
      if (bootPayphoneNotice && !state.ui.payphoneNotice) {
        state.ui.payphoneNotice = bootPayphoneNotice;
        if (bootPayphoneNotice.status === "approved" && bootPayphoneNotice.plan) {
          state.subscription = bootPayphoneNotice.plan;
        }
        saveState();
        render();
      }
    });
})();
