(function () {
  const STORAGE_KEY = "planconect_state_v2";

  const ROUTE_META = {
    bienvenida: { title: "Bienvenida", auth: false },
    login: { title: "Inicio de sesión", auth: false },
    registro: { title: "Registro", auth: false },
    "google-auth": { title: "Iniciar sesión con Google", auth: false },
    "verificar-correo": { title: "Verificar correo", auth: false },
    recuperar: { title: "Recuperar contraseña", auth: false },
    onboarding: { title: "Configuración inicial", auth: false },
    panel: { title: "Inicio", auth: true },
    "mi-negocio": { title: "Mi negocio", auth: true },
    diagnostico: { title: "Diagnóstico del negocio", auth: true },
    estrategia: { title: "Estrategia", auth: true },
    lineas: { title: "Líneas temáticas", auth: true },
    calendario: { title: "Calendario editorial", auth: true },
    generador: { title: "Generador de contenido", auth: true },
    seguimiento: { title: "Seguimiento", auth: true },
    historial: { title: "Historial de planes", auth: true },
    planes: { title: "Planes y precios", auth: true },
    herramientas: { title: "Herramientas de Negocio", auth: true },
    activos: { title: "Herramientas de Negocio", auth: true },
    bio: { title: "Perfil y citas", auth: false },
    admin: { title: "Panel Administradora", auth: true, adminOnly: true }
  };

  const ADMIN_EMAILS = ["mariabarzola977@gmail.com", "admin@planconect.ec", "maria@planconect.ec"];
  const DEFAULT_GOOGLE_CLIENT_ID = "735688124807-gs8eh2hhp3ajg41j12fp0jknnh9jgif3.apps.googleusercontent.com";

  function isAdminEmail(email) {
    return ADMIN_EMAILS.includes((email || "").trim().toLowerCase());
  }

  function displayPlanName(planName) {
    if (planName === "Gratis") return "Free";
    if (planName === "Pro") return "Emprendedor";
    return planName || "Free";
  }

  function getPlanPrice(planName) {
    const prices = (state && state.adminData && state.adminData.planPrices) || { Gratis: 0, "Básico": 5, Pro: 10, Premium: 20 };
    if (planName === "Free") return Number(prices.Free ?? prices.Gratis ?? 0);
    if (planName === "Emprendedor") return Number(prices.Emprendedor ?? prices.Pro ?? 10);
    return Number(prices[planName] ?? 0);
  }

  const BEAUTY_INSPIRATION = [
    {
      cat: "Salón",
      niche: "Salón de belleza",
      img: "assets/salon.jpg",
      network: "Instagram",
      format: "Reel",
      title: "Transformación de balayage en 12 s",
      caption: "Muestra el cabello antes, aplicación rápida y brillo final con CTA a citas."
    },
    {
      cat: "Uñas",
      niche: "Uñas y manicure",
      img: "assets/nails.jpg",
      network: "TikTok",
      format: "Carrusel",
      title: "3 diseños minimalistas en tendencia",
      caption: "Tonos lavanda y rosa pastel ideales para citas de esta semana."
    },
    {
      cat: "Pestañas",
      niche: "Pestañas y cejas",
      img: "assets/lashes.jpg",
      network: "Instagram",
      format: "Historia",
      title: "Cuidados clave las primeras 24 horas",
      caption: "Consejo breve después de lifting o laminado para fidelizar clientas."
    },
    {
      cat: "Skincare",
      niche: "Maquillaje y Skincare",
      img: "assets/skincare.jpg",
      network: "TikTok",
      format: "Reel",
      title: "Rutina glowy de 3 pasos en casa",
      caption: "Educa rápido con productos reales e invita a tu diagnóstico facial."
    }
  ];

  function getPlansCatalog() {
    return [
      {
        id: "Gratis",
        title: "Free",
        badge: "Empieza hoy",
        pillBg: "#DCD2FA",
        pillColor: "#3A256B",
        price: `$${getPlanPrice("Gratis")}`,
        period: "para siempre",
        sub: "Prueba la plataforma sin costo",
        rec: false,
        btnText: "Empezar Free",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F4CE0" stroke-width="2"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z"/></svg>`,
        features: ["Perfil de marca y logo", "1 plan mensual", "8 ideas listas", "4 copys con IA", "1 red social"]
      },
      {
        id: "Básico",
        title: "Básico",
        badge: "Inicial",
        pillBg: "#E4E9FC",
        pillColor: "#2A356B",
        price: `$${getPlanPrice("Básico")}`,
        period: "/ mes",
        sub: "Ordena tus publicaciones",
        rec: false,
        btnText: "Elegir Básico",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B55B5" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>`,
        features: ["Todo lo de Free", "20 ideas mensuales", "12 copys + 4 guiones", "Hasta 2 redes sociales", "Exportación PDF"]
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
        features: ["40 ideas + 20 copys IA", "8 guiones para Reels", "Hasta 3 redes sociales", "Pilares y competencia", "Exportar PDF y Excel"]
      },
      {
        id: "Premium",
        title: "Premium",
        badge: "Estudio pro",
        pillBg: "#F6DCEB",
        pillColor: "#6B274C",
        price: `$${getPlanPrice("Premium")}`,
        period: "/ mes",
        sub: "Estrategia y métricas al máximo",
        rec: false,
        btnText: "Elegir Premium",
        icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C366B" stroke-width="2"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>`,
        features: ["80 ideas + 40 copys IA", "16 guiones para Reels", "Hasta 5 redes sociales", "Campañas y seguimiento", "Historial completo"]
      }
    ];
  }

  const NAV_ITEMS = [
    { id: "panel", label: "Inicio" },
    { id: "estrategia", label: "Mi Estrategia" },
    { id: "calendario", label: "Calendario Editorial" },
    { id: "generador", label: "Copilot de Guiones" },
    { id: "herramientas", label: "Herramientas de Negocio" },
    { id: "mi-negocio", label: "Editar perfil" }
  ];

  const BUSINESS_TYPES = [
    "Salón de belleza",
    "Uñas acrílicas",
    "Barbería",
    "Pestañas y cejas",
    "Skincare y faciales",
    "Maquillaje",
    "Spa"
  ];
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
        ["Escena 1 (0–3 s): Toma inicial del cabello y barba crecida en la silla", "Escena 2 (3–10 s): Detalle del degradado con máquina, navaja y toalla caliente", "Escena 3 (10–15 s): Giro al espejo mostrando el fade pulido + CTA WhatsApp"],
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
        ["Escena 1 (0–3 s): Plano detalle de textura del rostro o suero calmante", "Escena 2 (3–10 s): Aplicación en cabina con vapor suave o mascarilla", "Escena 3 (10–15 s): Piel hidratada bajo luz natural + CTA WhatsApp"],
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

  function getNicheProfile(bizType) {
    const t = (bizType || "").toLowerCase();
    if (t.includes("barber")) return NICHE_PROFILES.barberia;
    if (t.includes("uña") || t.includes("manic")) return NICHE_PROFILES.unas;
    if (t.includes("pestaña") || t.includes("ceja") || t.includes("lash")) return NICHE_PROFILES.pestanas;
    if (t.includes("skin") || t.includes("facial")) return NICHE_PROFILES.skincare;
    if (t.includes("maquill")) return NICHE_PROFILES.maquillaje;
    if (t.includes("spa")) return NICHE_PROFILES.spa;
    return NICHE_PROFILES.salon;
  }

  function computeStrategyMix(biz) {
    const goal = (biz?.monthlyGoal || "").toLowerCase();
    const tier = (biz?.priceTier || "Medio").toLowerCase();
    let edu = 30;
    let soc = 40;
    let ven = 30;
    if (goal.includes("stock") || goal.includes("producto") || goal.includes("promocion")) {
      edu = 35; soc = 25; ven = 40;
    } else if (goal.includes("confianza") || goal.includes("marca") || tier === "premium") {
      edu = 35; soc = 45; ven = 20;
    } else if (tier === "low-cost") {
      edu = 25; soc = 35; ven = 40;
    }
    return {
      education: edu,
      socialProof: soc,
      sales: ven,
      label: `${edu}% Educación · ${soc}% Prueba social · ${ven}% Venta`
    };
  }

  function getTrendAlertsForBusiness(biz) {
    const type = (biz?.type || "Salón de belleza").toLowerCase();
    const seedList = (state && state.adminData && Array.isArray(state.adminData.seedTrends))
      ? state.adminData.seedTrends.filter((t) => t.active !== false)
      : [];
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
      const rest = seedList.filter((t) => !matched.includes(t));
      return [...matched, ...rest].slice(0, 4);
    }
    const common = [
      { tag: "Audio viral · 12 s", title: "Transición rápida de 'Antes → Después' al ritmo del beat", action: "Graba 2 s sin filtro + corte con luz natural al resultado final." },
      { tag: "Formato ASMR", title: "Plano macro de textura, aplicación o brillo", action: "Graba de cerca sin música alta y añade subtítulos grandes." }
    ];
    if (type.includes("uña")) {
      return [
        { tag: "Tendencia Uñas", title: "\"¿Cuál elegirías para esta semana?\" (3 diseños en mano)", action: "Muestra 3 sets pastel y pide que voten en comentarios." },
        ...common
      ];
    }
    if (type.includes("barber")) {
      return [
        { tag: "Tendencia Barbería", title: "Transformación con fade + reacción frente al espejo", action: "0–3 s cabello largo, 3–12 s máquina en detalle, 12–18 s resultado." },
        ...common
      ];
    }
    if (type.includes("pestaña")) {
      return [
        { tag: "Tendencia Pestañas", title: "\"3 cosas que arruinan tu lifting en las primeras 24 h\"", action: "Lista rápida en pantalla mientras cepillas las pestañas." },
        ...common
      ];
    }
    return [
      { tag: "Tendencia Estética", title: "\"No te hagas este servicio sin saber esto primero\"", action: "Gancho directo en los primeros 3 s resolviendo una duda real." },
      ...common
    ];
  }

  function localHashtagPack(biz) {
    const cleanCity = (biz?.location || "TuCiudad").replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "");
    const type = (biz?.type || "Belleza").toLowerCase();
    const base = type.includes("uña") ? ["Uñas", "Manicure", "NailArt"]
      : type.includes("barber") ? ["Barberia", "Fade", "CorteMasculino"]
      : type.includes("pestaña") || type.includes("ceja") ? ["Pestañas", "LiftingDePestañas", "CejasPerfectas"]
      : type.includes("skin") || type.includes("facial") ? ["Skincare", "LimpiezaFacial", "PielGlow"]
      : type.includes("maquill") ? ["MaquillajePro", "PielBlindada", "MaquillajeEventos"]
      : type.includes("spa") ? ["SpaBienestar", "MasajeRelajante", "Aromaterapia"]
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

  function getBeautyImageForPost(post, biz) {
    const bizType = (biz?.type || "").toLowerCase();
    if (bizType.includes("barber")) return "assets/barber.jpg";
    if (bizType.includes("maquill")) return "assets/makeup.jpg";
    if (bizType.includes("spa")) return "assets/spa.jpg";
    if (bizType.includes("uña") || bizType.includes("manic")) return "assets/nails.jpg";
    if (bizType.includes("pestaña") || bizType.includes("ceja") || bizType.includes("lash")) return "assets/lashes.jpg";
    if (bizType.includes("skin") || bizType.includes("facial")) return "assets/skincare.jpg";
    const text = `${post?.title || ""} ${post?.line || ""}`.toLowerCase();
    if (text.includes("uña") || text.includes("manic") || text.includes("acrílic")) return "assets/nails.jpg";
    if (text.includes("pestaña") || text.includes("ceja") || text.includes("lifting")) return "assets/lashes.jpg";
    if (text.includes("skin") || text.includes("facial") || text.includes("cuidado") || text.includes("hidrat") || text.includes("lavar")) return "assets/skincare.jpg";
    if (text.includes("maquill")) return "assets/makeup.jpg";
    if (text.includes("spa") || text.includes("masaje")) return "assets/spa.jpg";
    const fmt = (post?.format || "").toLowerCase();
    if (fmt.includes("historia")) return "assets/nails.jpg";
    if (fmt.includes("carrusel")) return "assets/skincare.jpg";
    if (text.includes("detrás") || text.includes("equipo") || text.includes("testimonio")) return "assets/lashes.jpg";
    return "assets/salon.jpg";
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
    return getNicheProfile(biz?.type).opportunity;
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
    return "Reel vertical 15 s con luz natural · Publicar Jue o Sáb a las 19:00 hs cuando tus clientas planifican su cita.";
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

  async function sendVerificationEmail(email, name, code) {
    const cfg = (state.adminData && state.adminData.integrations) || {};
    // 1. Try EmailJS if configured by administradora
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
        if (res.ok) return { sent: true, via: "EmailJS" };
      } catch {}
    }
    // 2. Try Hostinger PHP mail endpoint when hosted on domain
    if (!isLocalApiHost() && window.location.protocol.startsWith("http")) {
      try {
        const res = await fetch("api/send-verification.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, name, code, fromEmail: cfg.fromEmail || "" })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.sent) return { sent: true, via: "Hostinger Correo" };
        }
      } catch {}
    }
    return { sent: false, via: "Vista previa local" };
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
      subscription: "Pro",
      business: {
        name: "Salón Brisa",
        logoDataUrl: "",
        type: "Salón de belleza",
        description: "Salón de belleza especializado en corte, coloración y cuidado capilar.",
        services: "Corte, color, tratamientos capilares, peinados",
        location: "Guayaquil",
        priceTier: "Medio",
        sectorLabel: "Belleza",
        networks: ["Instagram", "TikTok", "WhatsApp Business"],
        socialLinks: {
          instagram: "@salonbrisa.ec",
          tiktok: "@salonbrisa.ec",
          facebook: "Salón Brisa Studio",
          whatsapp: "+593990000000"
        },
        servicesCatalog: [
          { name: "Corte y diseño capilar", price: "$25" },
          { name: "Hidratación profunda", price: "$35" },
          { name: "Balayage luminoso", price: "$85" }
        ],
        tones: ["Cercano", "Profesional"],
        audience: "Mujeres y clientas que buscan cuidado personal",
        audienceNeed: "Cuidado capilar de confianza y reservas ágiles",
        bookingChannel: "WhatsApp",
        peakTime: "Tardes y fines de semana",
        monthlyGoal: "Llenar agenda",
        postsPerWeek: 2,
        preferredFormats: ["Reel", "Carrusel", "Historia", "Foto"]
      },
      assetsBank: [
        { id: "ast-1", service: "Salón / Balayage", stage: "Antes y Después", title: "Iluminación cálida sin maltrato", img: "assets/salon.jpg" },
        { id: "ast-2", service: "Uñas acrílicas", stage: "Resultado final", title: "Set almendra lavanda y rosa", img: "assets/nails.jpg" },
        { id: "ast-3", service: "Pestañas efecto rímel", stage: "Testimonio", title: "Lifting natural + rutina de cuidado", img: "assets/lashes.jpg" },
        { id: "ast-4", service: "Skincare y faciales", stage: "Proceso", title: "Limpieza glowy en 3 pasos", img: "assets/skincare.jpg" }
      ],
      funnel: {
        linkClicks: 64,
        whatsappBookings: 19
      },
      diagnosis: {
        caracteristicas: [
          "Salón de belleza moderno",
          "Servicios: corte, color y tratamientos",
          "Atención personalizada para cada cita"
        ],
        publico: [
          "Mujeres y familias de la zona",
          "Interesadas en cuidado capilar",
          "Buscan reservar por WhatsApp"
        ],
        necesidades: [
          "Mostrar resultados reales",
          "Dar confianza antes de reservar",
          "Mantener presencia constante"
        ],
        diferenciadores: [
          "Atención cercana y personalizada",
          "Experiencia del equipo",
          "Ubicación conveniente en la zona"
        ],
        oportunidades: [
          "Transformaciones antes y después",
          "Consejos de cuidado en casa",
          "Testimonios de clientas"
        ],
        competitors: ["", "", ""],
        competitorNotes: ["Pocas publicaciones educativas", "Solo promociones", "No muestran detrás de cámaras"],
        competitorInsights: [
          "Ofrecen poco contenido educativo: puedes ocupar ese espacio",
          "Pocos muestran el proceso detrás de cámaras"
        ]
      },
      strategy: {
        objetivos: [
          "Conseguir nuevos clientes",
          "Aumentar las reservas",
          "Fortalecer la confianza en la marca"
        ],
        estrategias: [
          "Publicar resultados reales cada semana",
          "Invitar a reservar por WhatsApp en cada publicación",
          "Mostrar al equipo para generar cercanía"
        ],
        pilares: [
          { tag: "Educativo", chipClass: "car", title: "Cuidado en casa", desc: "Consejos que te posicionan como experta" },
          { tag: "Comercial", chipClass: "his", title: "Promociones", desc: "Servicios y ofertas con fecha límite" },
          { tag: "Entretenimiento", chipClass: "reel", title: "Tendencias", desc: "Videos cortos y novedades del momento" },
          { tag: "Confianza", chipClass: "fot", title: "Testimonios", desc: "Resultados y opiniones de clientas" }
        ],
        recomendacion: "prioriza el contenido educativo y de confianza antes de las promociones."
      },
      thematicLines: [
        {
          id: "l1",
          title: "Antes y después",
          active: true,
          pilar: "Confianza",
          formats: ["Reel", "Foto"],
          example: "Transformación de color en 15 segundos.",
          frequency: "Cada 2 semanas",
          ideas: [
            "Antes y después de un corte con movimiento natural",
            "Transformación de color en 15 segundos",
            "Cambio de hidratación profunda en cabello seco",
            "Resultado real de balayage sin maltratar puntas"
          ]
        },
        {
          id: "l2",
          title: "Cuidado en casa",
          active: true,
          pilar: "Educativo",
          formats: ["Carrusel", "Reel"],
          example: "3 cuidados del cabello después de teñirlo.",
          frequency: "Cada 2 semanas",
          ideas: [
            "3 cuidados del cabello después de teñirlo",
            "Cómo lavar tu cabello sin dañarlo",
            "Errores comunes al usar plancha o secadora",
            "Rutina semanal de hidratación según tu tipo de cabello"
          ]
        },
        {
          id: "l3",
          title: "Detrás de cámaras",
          active: true,
          pilar: "Entretenimiento",
          formats: ["Reel", "Foto"],
          example: "Así preparamos el salón antes de abrir.",
          frequency: "Cada 2 semanas",
          ideas: [
            "Detrás de cámaras del salón: un día en 15 segundos",
            "Presentamos al equipo y su especialidad",
            "Cómo elegimos el tono ideal junto a cada clienta",
            "Preparando nuestras estaciones para recibirte"
          ]
        },
        {
          id: "l4",
          title: "Testimonios",
          active: true,
          pilar: "Confianza",
          formats: ["Historia", "Foto"],
          example: "Una clienta cuenta cómo fue su cambio de look.",
          frequency: "Cada 2 semanas",
          ideas: [
            "Testimonio de una clienta tras su primer corte en el salón",
            "Testimonio: cambio de look para evento especial",
            "Lo que más valoran nuestras clientas de tu ciudad",
            "Reseña real + resultado del tratamiento"
          ]
        },
        {
          id: "l5",
          title: "Promociones",
          active: true,
          pilar: "Comercial",
          formats: ["Historia", "Foto"],
          example: "Combo de corte y tratamiento hasta fin de mes.",
          frequency: "Al final del mes",
          ideas: [
            "Promoción de fin de mes: combo de corte y tratamiento",
            "Cupos disponibles esta semana en tu ciudad",
            "Paquete especial madre e hija",
            "Beneficio por reservar tu próxima cita con anticipación"
          ]
        },
        {
          id: "l6",
          title: "Tendencias",
          active: false,
          pilar: "Entretenimiento",
          formats: ["Reel"],
          example: "Colores de temporada que están pidiendo las clientas.",
          frequency: "Cuando haya novedades",
          ideas: [
            "Colores de temporada que están pidiendo las clientas",
            "Cortes en capas ligeras que son tendencia este mes",
            "Peinados rápidos para el clima húmedo de la costa",
            "3 estilos de ondas suaves para el fin de semana"
          ]
        }
      ],
      ui: {
        darkMode: false,
        calendarFilter: "Todas",
        selectedDay: 3,
        activePostId: "p3",
        selectedTrackingPostId: "p2",
        calendarView: "mes",
        showGeneratorPreview: false,
        editingField: null,
        editingDiagnosisKey: null,
        adminTab: "general",
        adminPayFilter: "Todos",
        adminUserStatusFilter: "Todos",
        adminTicketFilter: "Todos",
        adminSearch: "",
        accountMenuOpen: false,
        showFullMonthCal: false,
        copilotAdvancedOpen: false,
        expandedLineId: null,
        strategySubTab: "estrategia",
        toolsSubTab: "activos"
      },
      adminData: {
        integrations: {
          googleClientId: DEFAULT_GOOGLE_CLIENT_ID,
          emailjsServiceId: "",
          emailjsTemplateId: "",
          emailjsPublicKey: "",
          fromEmail: "no-reply@planconnect.com"
        },
        planPrices: { Gratis: 0, "Básico": 5, Pro: 10, Premium: 20 },
        paymentMethods: ["Transferencia bancaria", "Deuna / PayPhone", "Tarjeta"],
        cacEstimate: 14,
        churnHistory: [
          { month: "Ago", rate: 4.1 },
          { month: "Sep", rate: 3.8 },
          { month: "Oct", rate: 4.7 },
          { month: "Nov", rate: 4.0 },
          { month: "Dic", rate: 3.5 }
        ],
        accounts: [
          { id: "acc-1", businessName: "Salón Brisa", owner: "Camila Mendoza", email: "camila@salonbrisa.ec", type: "Salón de belleza", plan: "Pro", status: "Activo", renewalDate: "01 ene 2027", tokensUsed: 18400, scriptsCount: 26, aiLimited: false, isMainDemo: true },
          { id: "acc-2", businessName: "Spa Bruma Costa", owner: "Valeria Andrade", email: "valeria@spabruma.ec", type: "Skincare", plan: "Premium", status: "Activo", renewalDate: "15 dic 2026", tokensUsed: 34200, scriptsCount: 48, aiLimited: false },
          { id: "acc-3", businessName: "Barbería Costa Norte", owner: "Diego Morales", email: "diego@costanorte.ec", type: "Barbería", plan: "Básico", status: "Activo", renewalDate: "10 dic 2026", tokensUsed: 9800, scriptsCount: 14, aiLimited: false },
          { id: "acc-4", businessName: "Atelier Uñas Studio", owner: "Sofía Cevallos", email: "sofia@atelierunas.ec", type: "Uñas y estética", plan: "Pro", status: "Pendiente de pago", renewalDate: "03 dic 2026", tokensUsed: 84500, scriptsCount: 129, aiLimited: false },
          { id: "acc-5", businessName: "Estética Aura", owner: "Paula Viteri", email: "paula@esteticaaura.ec", type: "Uñas y estética", plan: "Gratis", status: "Activo", renewalDate: "—", tokensUsed: 5200, scriptsCount: 7, aiLimited: false },
          { id: "acc-6", businessName: "Lashes Glow Studio", owner: "Mónica Paredes", email: "monica@lashesglow.ec", type: "Pestañas", plan: "Pro", status: "En Prueba", renewalDate: "12 dic 2026", tokensUsed: 14600, scriptsCount: 19, aiLimited: false },
          { id: "acc-7", businessName: "Nails Studio Bella", owner: "Daniela Ríos", email: "daniela@nailsbella.ec", type: "Uñas y estética", plan: "Básico", status: "Cancelado", renewalDate: "01 dic 2026", tokensUsed: 4100, scriptsCount: 6, aiLimited: false }
        ],
        payments: [
          { id: "PAY-1041", invoice: "FAC-2026-041", date: "03 dic 2026", businessName: "Atelier Uñas Studio", plan: "Pro", amount: 10, method: "Transferencia bancaria", status: "Pendiente" },
          { id: "PAY-1040", invoice: "FAC-2026-040", date: "01 dic 2026", businessName: "Salón Brisa", plan: "Pro", amount: 10, method: "Deuna / PayPhone", status: "Pagado" },
          { id: "PAY-1039", invoice: "FAC-2026-039", date: "28 nov 2026", businessName: "Spa Bruma Costa", plan: "Premium", amount: 20, method: "Tarjeta", status: "Pagado" },
          { id: "PAY-1038", invoice: "FAC-2026-038", date: "25 nov 2026", businessName: "Barbería Costa Norte", plan: "Básico", amount: 5, method: "Transferencia bancaria", status: "Pagado" },
          { id: "PAY-1037", invoice: "FAC-2026-037", date: "15 nov 2026", businessName: "Atelier Uñas Studio", plan: "Pro", amount: 10, method: "Tarjeta", status: "Rechazado" }
        ],
        planChanges: [
          { id: "CHG-302", date: "01 dic 2026 · 09:40", businessName: "Salón Brisa", fromPlan: "Básico", toPlan: "Pro", actor: "Cliente (Planes y precios)" },
          { id: "CHG-301", date: "28 nov 2026 · 16:15", businessName: "Spa Bruma Costa", fromPlan: "Pro", toPlan: "Premium", actor: "Administradora" },
          { id: "CHG-300", date: "18 nov 2026 · 11:20", businessName: "Barbería Costa Norte", fromPlan: "Gratis", toPlan: "Básico", actor: "Cliente (Planes y precios)" }
        ],
        aiControl: {
          killSwitch: false,
          monthlyBudgetUsd: 18,
          apiSpendMonthUsd: 6.45,
          weeklyComparison: [
            { label: "Sem 1", rev: 12, cost: 1.4 },
            { label: "Sem 2", rev: 15, cost: 1.6 },
            { label: "Sem 3", rev: 18, cost: 1.75 },
            { label: "Sem 4", rev: 22, cost: 1.7 }
          ]
        },
        coupons: [
          { id: "cp-1", code: "ACADEMIA20", discountPct: 20, partner: "Alianza Escuelas de Estética", expires: "31 ene 2027", uses: 14, active: true },
          { id: "cp-2", code: "BIENVENIDA15", discountPct: 15, partner: "Campaña Lanzamiento Belleza", expires: "15 ene 2027", uses: 9, active: true }
        ],
        seedTrends: [
          { id: "tr-1", niche: "Salón de belleza", tag: "Tendencia Estética · Audio viral", title: "\"No te hagas este servicio sin saber esto primero\"", action: "Gancho directo en los primeros 3 s resolviendo una duda real antes de mostrar el resultado.", active: true },
          { id: "tr-2", niche: "Uñas y estética", tag: "Tendencia Uñas", title: "\"¿Cuál elegirías para esta semana?\" (3 diseños en mano)", action: "Muestra 3 sets pastel con luz natural y pide que voten en comentarios.", active: true },
          { id: "tr-3", niche: "Pestañas", tag: "Tendencia Pestañas", title: "\"3 cosas que arruinan tu lifting en las primeras 24 h\"", action: "Lista rápida en pantalla mientras cepillas las pestañas paso a paso.", active: true },
          { id: "tr-4", niche: "Todos", tag: "Formato ASMR · 12 s", title: "Plano macro de textura, aplicación o brillo con transición al beat", action: "Graba 2 s sin música alta con subtítulos grandes y llamado a reservar por WhatsApp.", active: true }
        ],
        supportTickets: [
          { id: "TCK-204", businessName: "Atelier Uñas Studio", owner: "Sofía Cevallos", category: "Facturación", subject: "Confirmar transferencia del plan Pro", message: "Hola, ya envié el comprobante por Deuna pero mi factura sigue como pendiente.", date: "03 dic 2026 · 10:15", status: "Abierto", reply: "" },
          { id: "TCK-203", businessName: "Lashes Glow Studio", owner: "Mónica Paredes", category: "Soporte técnico", subject: "Dónde copiar mi Link-in-Bio para Instagram", message: "Quiero poner el enlace de reservas en mi biografía, ¿en qué pestaña está?", date: "02 dic 2026 · 17:40", status: "Resuelto", reply: "Ingresa a Herramientas de Negocio → Conversión y citas y haz clic en Copiar Link-in-Bio." }
        ],
        cancellationSurveys: [
          { id: "CAN-11", date: "01 dic 2026", businessName: "Nails Studio Bella", plan: "Básico", reason: "No tengo tiempo para grabar", detail: "Me cuesta organizarme los fines de semana." },
          { id: "CAN-10", date: "26 nov 2026", businessName: "Studio K-Beauty", plan: "Pro", reason: "Se me hace caro", detail: "Volveré cuando suban mis clientas fijas." },
          { id: "CAN-09", date: "19 nov 2026", businessName: "Glam Express", plan: "Básico", reason: "No tengo tiempo para grabar", detail: "Necesito plantillas todavía más cortas." }
        ]
      },
      activePlanId: "plan-dic-2026",
      plans: [
        {
          id: "plan-dic-2026",
          name: "Plan de diciembre 2026",
          monthLabel: "Diciembre 2026",
          shortMonth: "dic",
          year: 2026,
          startOffset: 1, // Martes 1 de diciembre 2026
          daysInMonth: 31,
          todayDay: 3,
          networks: ["Instagram", "TikTok"],
          status: "Activo",
          posts: [
            {
              id: "p1",
              day: 1,
              weekday: "Martes",
              title: "Antes y después de un corte",
              format: "Reel",
              network: "Instagram",
              line: "Antes y después",
              objective: "Mostrar resultados reales",
              status: "Publicada",
              metricsRegistered: true,
              metrics: { reach: 1420, interactions: 138, views: 1890, newFollowers: 19 },
              content: {
                idea: "Mostrar la transformación completa de un corte con movimiento natural en 12 segundos.",
                titulo: "De puntas sin forma a un corte lleno de vida",
                copy: "Un buen corte cambia cómo te sientes toda la semana. Mira este antes y después pensado para el día a día.",
                cta: "Escríbenos por WhatsApp para agendar tu valoración.",
                guion: [
                  "Escena 1 (0–3 s): Toma inicial del cabello antes del corte con texto 'Así llegó hoy'",
                  "Escena 2 (3–8 s): Proceso rápido de corte y secado en el salón",
                  "Escena 3 (8–12 s): Resultado final con movimiento y llamado a reservar"
                ],
                hashtags: "#SalonDeBelleza #AntesYDespues #TuCiudad #CorteDeCabello"
              }
            },
            {
              id: "p2",
              day: 2,
              weekday: "Miércoles",
              title: "3 cuidados del cabello en casa",
              format: "Carrusel",
              network: "Instagram",
              line: "Cuidado en casa",
              objective: "Educar y posicionar",
              status: "Publicada",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Carrusel práctico con 3 pasos simples para prolongar la suavidad y el color desde casa.",
                titulo: "3 cuidados clave después de ir al salón",
                copy: "Tu rutina en casa hace que el tratamiento dure mucho más. Guarda este carrusel para tenerlo siempre a mano.",
                cta: "Guarda este post o escríbenos por WhatsApp si quieres saber qué producto te conviene.",
                guion: [
                  "Lámina 1: Portada con título atractivo y promesa clara",
                  "Lámina 2–4: Un cuidado práctico por lámina con explicación breve",
                  "Lámina 5: Invitación a consultar por WhatsApp según tu tipo de cabello"
                ],
                hashtags: "#CuidadoCapilar #TipsDeBelleza #TuCiudad #SalonBrisa"
              }
            },
            {
              id: "p3",
              day: 3,
              weekday: "Jueves",
              title: "Detrás de cámaras del salón",
              format: "Reel",
              network: "Instagram",
              line: "Detrás de cámaras",
              objective: "Generar confianza",
              status: "Pendiente",
              isToday: true,
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Un día en el salón, en 15 segundos.",
                titulo: "Así nos preparamos para recibirte",
                copy: "Detrás de cada cambio de look hay un equipo que te escucha. Reserva tu cita por WhatsApp.",
                cta: "Escríbenos por WhatsApp y reserva tu cita.",
                guion: [
                  "Escena 1 (0–3 s): apertura del salón por la mañana, texto en pantalla",
                  "Escena 2 (3–10 s): el equipo prepara las estaciones y atiende a una clienta",
                  "Escena 3 (10–15 s): sonrisa final y llamado a reservar"
                ],
                hashtags: "#SalonDeBelleza #TuCiudad #DetrasDeCamaras"
              }
            },
            {
              id: "p4",
              day: 7,
              weekday: "Lunes",
              title: "Testimonio de una clienta",
              format: "Historia",
              network: "Instagram",
              line: "Testimonios",
              objective: "Generar confianza",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Compartir la experiencia auténtica de una clienta tras su tratamiento capilar.",
                titulo: "Lo que nos cuentan después de su cita",
                copy: "Nada nos alegra más que verte salir tranquila y feliz con tu cabello.",
                cta: "Toca el botón de WhatsApp y separa tu espacio esta semana.",
                guion: [
                  "Historia 1: Foto del resultado con frase textual de la clienta",
                  "Historia 2: Encuesta rápida '¿Qué servicio te gustaría probar?'",
                  "Historia 3: Enlace directo a WhatsApp para reservar"
                ],
                hashtags: "#TestimonioReal #ClientasFelices #TuCiudad"
              }
            },
            {
              id: "p5",
              day: 10,
              weekday: "Jueves",
              title: "Transformación de color",
              format: "Reel",
              network: "TikTok",
              line: "Antes y después",
              objective: "Aumentar reservas",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Transición rápida mostrando cómo logramos un tono luminoso sin maltratar la fibra capilar.",
                titulo: "Color luminoso y cabello sano al mismo tiempo",
                copy: "Cada tono se adapta a tu piel y rutina para que luzca natural incluso semanas después.",
                cta: "Envíanos una foto de tu cabello por WhatsApp y te asesoramos.",
                guion: [
                  "Escena 1 (0–3 s): Diagnóstico inicial del tono actual",
                  "Escena 2 (3–9 s): Aplicación del color y tratamiento protector",
                  "Escena 3 (9–15 s): Resultado bajo luz natural con CTA"
                ],
                hashtags: "#ColoracionCapilar #Balayage #TikTokBelleza #TuCiudad"
              }
            },
            {
              id: "p6",
              day: 14,
              weekday: "Lunes",
              title: "Cómo lavar tu cabello sin dañarlo",
              format: "Carrusel",
              network: "Instagram",
              line: "Cuidado en casa",
              objective: "Educar a la audiencia",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Guía paso a paso para lavar el cuero cabelludo sin resecar las puntas.",
                titulo: "¿Seguro que estás lavando bien tu cabello?",
                copy: "Pequeños cambios en la ducha evitan el frizz y la resequedad. Desliza para ver los 4 pasos.",
                cta: "Comenta 'GUÍA' o escríbenos por WhatsApp para recomendarte un tratamiento.",
                guion: [
                  "Lámina 1: Pregunta gancho sobre lavado diario",
                  "Lámina 2: Temperatura del agua y cantidad de shampoo",
                  "Lámina 3: Masaje suave solo en raíz",
                  "Lámina 4: Acondicionador de medios a puntas + CTA"
                ],
                hashtags: "#CabelloSano #RutinaCapilar #ConsejosDeBelleza"
              }
            },
            {
              id: "p7",
              day: 17,
              weekday: "Jueves",
              title: "Presentamos al equipo",
              format: "Reel",
              network: "Instagram",
              line: "Detrás de cámaras",
              objective: "Fortalecer cercanía",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Video breve presentando a las estilistas del salón y qué servicio disfrutan más realizar.",
                titulo: "Las manos expertas detrás de tu cambio de look",
                copy: "Queremos que desde antes de llegar sepas quién te va a atender y te sientas como en casa.",
                cta: "Agenda con tu especialista favorita por WhatsApp.",
                guion: [
                  "Escena 1 (0–4 s): Saludo del equipo frente al espejo",
                  "Escena 2 (4–11 s): Cada estilista dice su nombre y su servicio favorito",
                  "Escena 3 (11–15 s): Invitación cálida a visitar el salón en tu ciudad"
                ],
                hashtags: "#EquipoSalonBrisa #TuCiudad #AtencionPersonalizada"
              }
            },
            {
              id: "p8",
              day: 21,
              weekday: "Lunes",
              title: "Testimonio: cambio de look",
              format: "Historia",
              network: "Instagram",
              line: "Testimonios",
              objective: "Generar confianza",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Secuencia de 3 historias con el antes, la opinión de la clienta y los horarios disponibles.",
                titulo: "Un cambio sutil que ilumina todo el rostro",
                copy: "Cuando nos dicen 'quedó justo como lo imaginaba', sabemos que valió cada minuto.",
                cta: "Reserva tu cita de diciembre por WhatsApp.",
                guion: [
                  "Historia 1: Antes y después en collage",
                  "Historia 2: Audio o cita breve de la clienta",
                  "Historia 3: Sticker de WhatsApp con horarios de la semana"
                ],
                hashtags: "#CambioDeLook #Testimonio #SalonDeBelleza"
              }
            },
            {
              id: "p9",
              day: 28,
              weekday: "Lunes",
              title: "Promoción de fin de año",
              format: "Historia",
              network: "Instagram",
              line: "Promociones",
              objective: "Convertir reservas",
              status: "Pendiente",
              metricsRegistered: false,
              metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
              content: {
                idea: "Oferta clara con fecha límite: combo de corte + hidratación profunda para cerrar diciembre.",
                titulo: "Últimos días de diciembre: combo corte + hidratación",
                copy: "Regálate un momento para ti antes de que termine el año. Cupos limitados hasta el 31 de diciembre.",
                cta: "Escríbenos 'COMBO' por WhatsApp y aparta tu horario hoy.",
                guion: [
                  "Historia 1: Placa limpia con qué incluye el combo y hasta qué día aplica",
                  "Historia 2: Foto de resultado de hidratación",
                  "Historia 3: Botón directo a WhatsApp con pocos cupos"
                ],
                hashtags: "#PromocionDiciembre #TuCiudad #CuidadoCapilar"
              }
            }
          ]
        },
        {
          id: "plan-nov-2026",
          name: "Plan de noviembre 2026",
          monthLabel: "Noviembre 2026",
          shortMonth: "nov",
          year: 2026,
          startOffset: 6, // Domingo 1 de noviembre 2026
          daysInMonth: 30,
          todayDay: null,
          networks: ["Instagram"],
          status: "Archivado",
          posts: [
            {
              id: "np1",
              day: 5,
              weekday: "Jueves",
              title: "Bienvenida de noviembre en el salón",
              format: "Foto",
              network: "Instagram",
              line: "Detrás de cámaras",
              objective: "Mantener presencia",
              status: "Publicada",
              metricsRegistered: true,
              metrics: { reach: 980, interactions: 84, views: 980, newFollowers: 11 },
              content: {
                idea: "Foto luminosa del salón listo para iniciar el mes.",
                titulo: "Empezamos noviembre cuidando tu cabello",
                copy: "Nuevo mes, misma dedicación en cada cita. Te esperamos en tu ciudad.",
                cta: "Reserva por WhatsApp.",
                guion: [
                  "Foto principal: Espacio ordenado con luz natural",
                  "Texto breve de bienvenida y horarios de atención"
                ],
                hashtags: "#SalonBrisa #TuCiudad #Noviembre"
              }
            },
            {
              id: "np2",
              day: 12,
              weekday: "Jueves",
              title: "Hidratación profunda paso a paso",
              format: "Reel",
              network: "Instagram",
              line: "Cuidado en casa",
              objective: "Educar y generar reservas",
              status: "Publicada",
              metricsRegistered: true,
              metrics: { reach: 1650, interactions: 162, views: 2100, newFollowers: 24 },
              content: {
                idea: "Mostrar cómo funciona nuestro ritual de hidratación en el salón.",
                titulo: "Así recuperamos el brillo en una sola sesión",
                copy: "Si sientes tus puntas secas, este tratamiento devuelve suavidad desde la primera aplicación.",
                cta: "Agenda tu sesión por WhatsApp.",
                guion: [
                  "Escena 1: Cabello antes del ritual",
                  "Escena 2: Aplicación del tratamiento y masaje",
                  "Escena 3: Cabello suelto y brillante"
                ],
                hashtags: "#HidratacionCapilar #SalonDeBelleza #TuCiudad"
              }
            },
            {
              id: "np3",
              day: 19,
              weekday: "Jueves",
              title: "Antes y después de iluminación suave",
              format: "Carrusel",
              network: "Instagram",
              line: "Antes y después",
              objective: "Mostrar resultados",
              status: "Publicada",
              metricsRegistered: true,
              metrics: { reach: 1290, interactions: 115, views: 1290, newFollowers: 14 },
              content: {
                idea: "Comparativa clara en carrusel del antes, el proceso y el acabado final.",
                titulo: "Iluminación sutil sin perder naturalidad",
                copy: "Ideal si quieres darle luz a tu rostro con bajo mantenimiento.",
                cta: "Escríbenos para asesorarte.",
                guion: [
                  "Lámina 1: Antes",
                  "Lámina 2: Durante",
                  "Lámina 3: Resultado final"
                ],
                hashtags: "#IluminacionCapilar #AntesYDespues #TuCiudad"
              }
            },
            {
              id: "np4",
              day: 26,
              weekday: "Jueves",
              title: "Promo cierre de noviembre",
              format: "Historia",
              network: "Instagram",
              line: "Promociones",
              objective: "Generar citas",
              status: "Publicada",
              metricsRegistered: true,
              metrics: { reach: 740, interactions: 53, views: 740, newFollowers: 8 },
              content: {
                idea: "Recordatorio en historias con los últimos turnos disponibles del mes.",
                titulo: "Últimos cupos de noviembre",
                copy: "Aprovecha el paquete de corte + cepillado antes del sábado.",
                cta: "Aparta tu cita por WhatsApp.",
                guion: [
                  "Historia única con oferta y enlace a WhatsApp"
                ],
                hashtags: "#TuCiudad #Promocion"
              }
            }
          ]
        }
      ]
    };
  }

  function sanitizeLocationData(st) {
    if (!st || typeof st !== "object") return st;
    if (st.business) {
      if (/v[ií]a a la costa/i.test(st.business.location || "")) st.business.location = "Tu ciudad";
      if (/v[ií]a a la costa/i.test(st.business.description || "")) {
        st.business.description = String(st.business.description).replace(/v[ií]a a la costa/gi, "tu ciudad");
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

  function getInitialRoute() {
    const hash = (window.location.hash || "").replace(/^#/, "");
    if (hash && ROUTE_META[hash]) {
      if (ROUTE_META[hash].auth && !state.session.loggedIn) {
        return "login";
      }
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
        if (data.settings.payment_methods) state.adminData.paymentMethods = data.settings.payment_methods;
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

  function getActivePlan() {
    return state.plans.find((p) => p.id === state.activePlanId) || state.plans[0];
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
    const hash = (window.location.hash || "").replace(/^#/, "");
    if (!hash) {
      currentRoute = state.session.loggedIn ? "panel" : "bienvenida";
      render();
      return;
    }
    if (ROUTE_META[hash] && hash !== currentRoute) {
      if (ROUTE_META[hash].auth && !state.session.loggedIn) {
        currentRoute = "login";
      } else if (ROUTE_META[hash].adminOnly && state.session.role !== "admin") {
        showToast("Acceso restringido: solo para la administradora");
        currentRoute = "panel";
      } else {
        currentRoute = hash;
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

  function downloadPlanCSV(plan) {
    const header = ["Día", "Fecha", "Publicación", "Formato", "Red social", "Línea temática", "Objetivo", "Estado", "Título", "Copy", "CTA", "Hashtags", "Alcance", "Interacciones", "Visualizaciones", "Nuevos seguidores"];
    const rows = plan.posts
      .slice()
      .sort((a, b) => a.day - b.day)
      .map((p) => [
        p.weekday || getWeekdayName(plan, p.day),
        `${p.day} ${plan.shortMonth} ${plan.year}`,
        p.title,
        p.format,
        p.network,
        p.line,
        p.objective,
        p.status,
        p.content?.titulo || "",
        p.content?.copy || "",
        p.content?.cta || "",
        p.content?.hashtags || "",
        p.metrics?.reach ?? "",
        p.metrics?.interactions ?? "",
        p.metrics?.views ?? "",
        p.metrics?.newFollowers ?? ""
      ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${plan.name.toLowerCase().replace(/\s+/g, "_")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Archivo Excel (.csv) de "${plan.name}" descargado`);
  }

  function exportPlanPDF(plan) {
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
    const np = getNicheProfile(b.type);
    const servicesList = b.services ? b.services : np.servicesText;
    const netText = b.networks.length ? b.networks.join(", ") : "Instagram y WhatsApp";
    state.diagnosis.caracteristicas = [
      `${b.type} con atención cercana`,
      `Servicios: ${servicesList}`,
      `Ubicado en ${b.location || "Tu ciudad"}`
    ];
    state.diagnosis.publico = [
      b.audience || np.audienceText,
      `Interesados en ${b.type.toLowerCase()}`,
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
      `Ubicación conveniente en ${b.location || "la zona"}`
    ];
    state.diagnosis.oportunidades = [
      np.recommendations[0]?.what || "Transformaciones antes y después",
      np.recommendations[1]?.what || "Consejos prácticos de cuidado en casa",
      "Testimonios de clientes satisfechos"
    ];
  }

  function applyNicheToWorkspace(overwriteDefaults = true) {
    const b = state.business;
    const np = getNicheProfile(b.type);
    if (overwriteDefaults || !b.services) b.services = np.servicesText;
    if (overwriteDefaults || !b.audience) b.audience = np.audienceText;
    b.servicesCatalog = np.servicesCatalog.map((s) => ({ ...s }));
    state.thematicLines = np.lines.map((l) => ({
      ...l,
      formats: [...l.formats],
      ideas: [...l.ideas]
    }));
    state.strategy.objetivos = [
      b.monthlyGoal || "Aumentar reservas cada semana",
      `Convertir vistas de ${np.label.toLowerCase()} en citas por ${b.bookingChannel || "WhatsApp"}`,
      `Posicionar a ${b.name} en ${b.location || "Tu ciudad"}`
    ];
    state.strategy.estrategias = [
      np.recommendations[0]?.what || `Publicar transformaciones de ${np.label.toLowerCase()}`,
      `Invitar a reservar por ${b.bookingChannel || "WhatsApp"} en cada publicación`,
      np.recommendations[1]?.what || "Alternar consejos en casa con testimonios reales"
    ];
    state.assetsBank = np.lines.slice(0, 3).map((l, idx) => ({
      id: `ast-${np.label.toLowerCase().replace(/[^a-z0-9]/g, "")}-${idx + 1}`,
      service: l.title,
      stage: l.pilar === "Prueba social" ? "Antes y Después" : l.pilar === "Educativo" ? "Proceso y tips" : "Promoción directa",
      title: l.example || l.ideas?.[0] || l.title,
      img: getBeautyImageForPost({ title: l.title, line: l.title }, b)
    }));
    regenerateDiagnosisFromBusiness();
    buildCalendarFromLines(getActivePlan());
  }

  function buildCalendarFromLines(targetPlan) {
    const plan = targetPlan || getActivePlan();
    const np = getNicheProfile(state.business.type);
    const activeLines = state.thematicLines.filter((l) => l.active);
    const linesPool = activeLines.length ? activeLines : state.thematicLines;
    const selectedFormats = state.business.preferredFormats.length ? state.business.preferredFormats : ["Reel", "Carrusel", "Historia", "Foto"];
    const networks = state.business.networks.filter((n) => n !== "WhatsApp Business");
    const netPool = networks.length ? networks : ["Instagram"];
    const perWeek = Number(state.business.postsPerWeek || 2);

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

    const generated = daySlots
      .filter((d) => d <= plan.daysInMonth)
      .map((day, idx) => {
        const line = linesPool[idx % linesPool.length];
        const allowedFormats = line.formats.filter((f) => selectedFormats.includes(f));
        const fmt = (allowedFormats[0] || line.formats[0] || selectedFormats[idx % selectedFormats.length] || "Reel");
        const network = netPool[idx % netPool.length];
        const ideaTitle = (line.ideas && line.ideas[idx % line.ideas.length]) || line.example || line.title;
        const old = prevByDay[day];
        const weekday = getWeekdayName(plan, day);
        const scriptSample = np.scripts[idx % np.scripts.length] || np.scripts[0];
        const cleanTags = [...np.hashtags.slice(0, 3), `#${(state.business.location || "TuCiudad").replace(/\s+/g, "")}`].join(" ");
        return {
          id: old ? old.id : `p_${plan.id}_${day}`,
          day,
          weekday,
          title: ideaTitle.length > 44 ? ideaTitle.slice(0, 41) + "..." : ideaTitle,
          format: fmt,
          network,
          line: line.title,
          objective: line.pilar === "Comercial" ? "Aumentar reservas" : line.pilar === "Educativo" ? "Educar a la audiencia" : "Generar confianza",
          status: (plan.todayDay && day < plan.todayDay) ? "Publicada" : (old ? old.status : "Programada"),
          isToday: day === plan.todayDay,
          metricsRegistered: old ? old.metricsRegistered : false,
          metrics: old ? old.metrics : { reach: "", interactions: "", views: "", newFollowers: "" },
          content: {
            idea: ideaTitle,
            titulo: np.hooks[idx % np.hooks.length] || `${line.title}: ${ideaTitle}`,
            copy: `En ${state.business.name} (${np.label} en ${state.business.location}) te mostramos: ${ideaTitle}. Escríbenos por ${state.business.bookingChannel || "WhatsApp"} para reservar.`,
            cta: `Escríbenos por ${state.business.bookingChannel || "WhatsApp"} y reserva tu cita.`,
            guion: [
              scriptSample[0] || `Escena 1 (0–3 s): Gancho visual sobre "${ideaTitle}"`,
              scriptSample[1] || `Escena 2 (3–10 s): Proceso real de ${np.label.toLowerCase()} en ${state.business.name}`,
              scriptSample[2] || `Escena 3 (10–15 s): Resultado final e invitación a reservar`
            ],
            hashtags: cleanTags
          }
        };
      });

    plan.posts = generated;
    plan.networks = netPool;
    state.ui.selectedDay = generated[0]?.day || 1;
    state.ui.activePostId = generated.find((p) => p.isToday)?.id || generated[0]?.id || null;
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
    const navIcons = {
      panel: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>`,
      estrategia: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v3M21 12h-3"/></svg>`,
      calendario: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
      generador: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>`,
      herramientas: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6"/></svg>`,
      "mi-negocio": `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
    };
    const inAdminMode = isAdmin && currentRoute === "admin";
    let admTab = state.ui.adminTab || "general";
    if (admTab === "pagos") admTab = "financiero";
    if (admTab === "negocios" || admTab === "cambios" || admTab === "config") admTab = "usuarios";

    const adminNavItems = [
      { id: "general", icon: "📊", label: "Dashboard General" },
      { id: "financiero", icon: "💳", label: "Finanzas y Pasarela" },
      { id: "ia", icon: "🤖", label: "Costos IA y Tokens" },
      { id: "usuarios", icon: "👥", label: "Usuarios y Nichos" },
      { id: "soporte", icon: "💬", label: "Soporte y Cancelaciones" }
    ];

    const lotusSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20c4.5 0 7.5-3 7.5-7-2.5 0-4.8 1-7.5 3.5C9.3 14 7 13 4.5 13c0 4 3 7 7.5 7z"/><path d="M12 16.5c2.2-2.8 3-6.5 0-11-3 4.5-2.2 8.2 0 11z"/></svg>`;
    const gearSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
    return `
      <aside class="side">
        <div>
          <div class="brand-row" data-nav="${inAdminMode ? "admin" : "panel"}">
            <span class="brand-emblem">${lotusSvg}</span>
            <span class="brand">PlanConect</span>
          </div>
          ${inAdminMode ? `
            <div class="side-role-sep">
              <span>🛡️ Administración</span>
              <span class="badge-admin" style="margin:0">Admin</span>
            </div>
          ` : `
            <div class="sub">${escapeHtml(b.sectorLabel || b.type)} · ${escapeHtml(b.location || "Tu ciudad")}</div>
          `}
        </div>
        <nav>
          ${inAdminMode ? `
            ${adminNavItems.map((item) => `
              <a href="#admin" class="${admTab === item.id ? "on" : ""}" data-adm-nav="${item.id}"><span>${item.icon}</span><span>${escapeHtml(item.label)}</span></a>
            `).join("")}
            <div class="side-switch-link">
              <a href="#panel" data-nav="panel"><span>🌸</span><span>Vista de salón (Inicio)</span></a>
            </div>
          ` : `
            ${NAV_ITEMS.map((item) => `
              <a href="#${item.id}" class="${activeParent === item.id ? "on" : ""}" data-nav="${item.id}">${navIcons[item.id] || ""}<span>${escapeHtml(item.label)}</span></a>
            `).join("")}
            ${isAdmin ? `
              <div class="side-switch-link">
                <a href="#admin" data-nav="admin">🛡️ <span>Administración</span> <span class="badge-admin">Admin</span></a>
              </div>
            ` : ""}
          `}
        </nav>
        <div class="biz-account-wrap">
          ${popOpen ? `
            <div class="account-popover" role="menu" aria-label="Menú de cuenta">
              ${inAdminMode ? `<button type="button" class="account-pop-item" data-nav="panel">🌸 Ver app como salón</button>` : ""}
              <button type="button" class="account-pop-item" data-nav="mi-negocio">✏️ Editar perfil</button>
              <button type="button" class="account-pop-item" data-nav="planes">✨ Cambiar plan (${escapeHtml(displayPlanName(state.subscription))})</button>
              <button type="button" class="account-pop-item" data-toggle-theme>${isDark ? "☀️ Modo claro" : "🌙 Modo oscuro"}</button>
              ${isAdmin && !inAdminMode ? `<button type="button" class="account-pop-item" data-nav="admin">🛡️ Panel Administradora</button>` : ""}
              <div class="account-pop-sep"></div>
              <button type="button" class="account-pop-item danger" id="btn-logout">🚪 Cerrar sesión</button>
            </div>
          ` : ""}
          <button type="button" class="biz-profile-trigger" id="btn-account-menu" aria-expanded="${popOpen ? "true" : "false"}" title="Opciones de cuenta y negocio">
            <span class="biz-profile-main">
              <span class="biz-logo">${renderLogoContent(isAdmin ? state.session.userName : b.name)}</span>
              <span class="biz-profile-meta">
                <b>${escapeHtml(isAdmin ? `${state.session.userName} (Admin)` : (b.name || "Salón Brisa"))}</b>
                <span>Plan ${escapeHtml(displayPlanName(state.subscription))}</span>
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

    return `
      <div class="welcome">
        <div class="w-wrap">
          <header class="w-nav">
            <div class="w-brand-group">
              <div class="w-logo-mark">P</div>
              <span class="brand" data-nav="bienvenida">PlanConect</span>
            </div>
            <div class="w-nav-acts">
              ${renderThemeButton("")}
              <button class="cta ghost sm" type="button" data-nav="login">Iniciar sesión</button>
              <button class="cta sm" type="button" data-nav="registro">Registrarse</button>
            </div>
          </header>

          <section class="w-hero">
            <div class="w-hero-copy">
              <h1>Tu agenda de belleza llena, <span class="w-grad">cada semana</span></h1>
              <p class="lead">Ideas por rubro, guiones listos y Link-in-Bio directo a tu WhatsApp.</p>
              <div class="w-ctas">
                <button class="cta" type="button" data-nav="registro">Crear cuenta gratis</button>
                <button class="cta ghost" type="button" data-nav="login">Iniciar sesión</button>
              </div>
              <div style="margin-top:4px">${renderSocialIcons(["Instagram", "TikTok", "Facebook", "WhatsApp Business"], 22)}</div>
            </div>

            <div class="w-mockup">
              <div class="w-mockup-top">
                <div style="display:flex;align-items:center;gap:8px">
                  <span style="width:10px;height:10px;border-radius:50%;background:#6F4CE0;display:inline-block"></span>
                  <b>Salón Brisa · Diciembre 2026</b>
                </div>
                <span class="chip reel">Calendario listo</span>
              </div>
              <div class="w-mockup-grid">
                <div class="w-mini-cal">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b style="font-size:13px">Tu semana visual</b>
                    ${renderSocialIcons(["Instagram", "TikTok"], 16)}
                  </div>
                  <div class="w-cal-days">
                    <div class="w-cal-cell lav"><span>Mar 1</span><b>Reel</b></div>
                    <div class="w-cal-cell blue"><span>Mié 2</span><b>Carrusel</b></div>
                    <div class="w-cal-cell pink"><span>Jue 3</span><b>Historia</b></div>
                    <div class="w-cal-cell"><span>Vie 4</span><b>Libre</b></div>
                    <div class="w-cal-cell blue"><span>Lun 7</span><b>Tips</b></div>
                    <div class="w-cal-cell lav"><span>Jue 10</span><b>Antes/D.</b></div>
                    <div class="w-cal-cell pink"><span>Lun 14</span><b>Promo</b></div>
                    <div class="w-cal-cell"><span>Jue 17</span><b>Equipo</b></div>
                  </div>
                </div>
                <div class="w-mini-reel">
                  <img src="assets/salon.jpg" alt="Ejemplo visual de salón">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <span class="chip reel">Reel listo</span>
                    ${renderSocialIcon("Instagram", 16)}
                  </div>
                  <b style="font-size:13px;line-height:1.25">Transformación en 15 s</b>
                  <span class="hint" style="font-size:12px">Guion + copy + CTA directo</span>
                </div>
                <div class="w-mini-stat">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b style="font-size:13px">Resultados</b>
                    <span class="chip car">+38%</span>
                  </div>
                  <div class="w-stat-bars">
                    <span style="height:38%"></span>
                    <span class="pk" style="height:56%"></span>
                    <span style="height:48%"></span>
                    <span class="hi" style="height:82%"></span>
                    <span class="pk" style="height:68%"></span>
                    <span class="hi" style="height:96%"></span>
                  </div>
                  <span class="hint" style="font-size:12px">Más citas desde tus redes</span>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div class="w-sec-head">
              <div>
                <h2>Todo lo que tu negocio de belleza necesita</h2>
              </div>
            </div>
            <div class="grid4" style="margin-top:0">
              <article class="card w-benefit lav">
                <div class="w-benefit-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/></svg>
                </div>
                <h3 style="margin:0;font-size:18px">Estrategia por rubro</h3>
                <p class="lead" style="font-size:14px">Peluquería, barbería, uñas, spa o maquillaje adaptados al instante.</p>
              </article>
              <article class="card w-benefit pink">
                <div class="w-benefit-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>
                </div>
                <h3 style="margin:0;font-size:18px">Calendario visual</h3>
                <p class="lead" style="font-size:14px">Publicaciones con portadas, fechas y guiones 0–20 s listos.</p>
              </article>
              <article class="card w-benefit blue">
                <div class="w-benefit-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                </div>
                <h3 style="margin:0;font-size:18px">Banco visual</h3>
                <p class="lead" style="font-size:14px">Tus antes y después ordenados con hashtags listos para copiar.</p>
              </article>
              <article class="card w-benefit">
                <div class="w-benefit-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
                </div>
                <h3 style="margin:0;font-size:18px">Link-in-Bio + Citas</h3>
                <p class="lead" style="font-size:14px">Convierte vistas de Instagram y TikTok en reservas por WhatsApp.</p>
              </article>
            </div>
          </section>

          <section>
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
        </div>
      </div>
    `;
  }

  function renderLogin() {
    return `
      ${renderThemeButton("theme-float")}
      <div class="auth">
        <aside class="left">
          <div class="brand" data-nav="bienvenida">PlanConect</div>
          <div>
            <h2>Tu contenido de belleza, con estrategia</h2>
            <p>Planifica qué publicar, cuándo y en qué formato para tu negocio en tu ciudad.</p>
            <ul class="pts">
              <li>Líneas temáticas pensadas para tu negocio</li>
              <li>Calendario editorial generado con IA</li>
              <li style="gap:10px">Formatos listos para ${renderSocialIcons(["Instagram", "TikTok"], 20)}</li>
            </ul>
          </div>
          <div class="mini">
            <b>Esta semana</b>
            <div class="r">
              <span>Antes y después de un corte</span>
              <span style="background:#7D6689;color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700">Reel</span>
            </div>
            <div class="r">
              <span>3 cuidados del cabello en casa</span>
              <span style="background:#E8C9C3;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700">Carrusel</span>
            </div>
          </div>
        </aside>
        <main class="right">
          <form class="form" id="login-form" autocomplete="off">
            <div>
              <h1>Iniciar sesión</h1>
              <p class="lead" style="margin-top:8px">Ingresa con tu correo electrónico o vincúlalo con Google.</p>
            </div>
            <div id="gis-login-wrap" style="display:flex;justify-content:center;min-height:42px"></div>
            <div class="sep">o con tu correo electrónico</div>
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
            <button class="cta" type="submit">Iniciar sesión</button>
            <p class="hint" style="text-align:center;margin:0">¿Aún no tienes cuenta? <a href="#registro" data-nav="registro">Registrarse</a> · <a href="#bienvenida" data-nav="bienvenida">Inicio</a></p>
          </form>
        </main>
      </div>
    `;
  }

  function renderRegistro() {
    return `
      ${renderThemeButton("theme-float")}
      <div class="auth">
        <aside class="left">
          <div class="brand" data-nav="bienvenida">PlanConect</div>
          <div>
            <h2>Empieza a planificar en minutos</h2>
            <p>Crea tu cuenta, cuéntanos de tu negocio y recibe tu primer calendario editorial.</p>
            <ul class="pts">
              <li>Gratis para comenzar</li>
              <li>Sin conocimientos técnicos</li>
              <li>Pensada para spas, salones y barberías</li>
            </ul>
          </div>
          <div class="mini">
            <b>Esta semana</b>
            <div class="r">
              <span>Antes y después de un corte</span>
              <span style="background:#7D6689;color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700">Reel</span>
            </div>
            <div class="r">
              <span>3 cuidados del cabello en casa</span>
              <span style="background:#E8C9C3;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700">Carrusel</span>
            </div>
          </div>
        </aside>
        <main class="right">
          <form class="form" id="register-form" autocomplete="off">
            <div>
              <h1>Registrarse</h1>
              <p class="lead" style="margin-top:8px">Crea tu cuenta con Google o con tu correo electrónico.</p>
            </div>
            <div id="gis-reg-wrap" style="display:flex;justify-content:center;min-height:42px"></div>
            <div class="sep">o regístrate con tu correo</div>
            <label class="f">Nombre completo
              <input type="text" id="reg-name" autocomplete="off" placeholder="Tu nombre" value="">
            </label>
            <label class="f">Correo electrónico
              <input type="email" id="reg-email" autocomplete="off" placeholder="tu@correo.com" value="" required>
            </label>
            <div>
              <label class="f">Crea una contraseña para PlanConect
                <input type="password" id="reg-pass" autocomplete="new-password" placeholder="Mínimo 8 caracteres" value="" required>
              </label>
              <div class="bar" style="margin-top:10px"><i id="pass-bar" style="width:10%"></i></div>
              <p class="hint" id="pass-hint" style="margin:6px 0 0">Ingresa una contraseña de al menos 8 caracteres</p>
            </div>
            <label class="chk">
              <input type="checkbox" id="reg-terms" checked>
              <span>Acepto los <a href="#" id="link-terms">términos de uso</a> y la <a href="#" id="link-privacy">política de privacidad</a>.</span>
            </label>
            <button class="cta" type="submit">Registrarse</button>
            <p class="hint" style="text-align:center;margin:0">¿Ya tienes cuenta? <a href="#login" data-nav="login">Iniciar sesión</a></p>
          </form>
        </main>
      </div>
    `;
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
      code: "482910",
      sent: false,
      via: "Vista previa local"
    };
    return `
      ${renderThemeButton("theme-float")}
      <div class="auth">
        <aside class="left">
          <div class="brand" data-nav="bienvenida">PlanConect</div>
          <div>
            <h2>Verifica tu correo electrónico</h2>
            <p>Confirmamos tu correo para proteger tu negocio y enviarte tu resumen editorial.</p>
            <ul class="pts">
              <li>Código único de 6 dígitos</li>
              <li>Cuenta vinculada a tu correo</li>
              <li>Acceso inmediato tras verificar</li>
            </ul>
          </div>
          <div class="mini">
            <b>Correo a verificar</b>
            <div class="r"><span>${escapeHtml(pv.email)}</span><span class="chip reel">Pendiente</span></div>
          </div>
        </aside>
        <main class="right">
          <form class="form" id="verify-email-form">
            <div>
              <h1>Revisa tu correo</h1>
              <p class="lead" style="margin-top:8px">Enviamos un código de verificación a <b>${escapeHtml(pv.email)}</b>.</p>
            </div>
            <div class="notice-box">
              ${pv.sent
                ? `<b>Correo enviado vía ${escapeHtml(pv.via)}.</b> Revisa tu bandeja de entrada o spam en Gmail.`
                : `<b>Estado de envío (${escapeHtml(pv.via)}):</b> En entorno local sin servidor SMTP activo, usa este código de prueba para continuar: <b style="font-size:17px;letter-spacing:2px;color:#7D6689">${escapeHtml(pv.code)}</b>`
              }
              <div style="margin-top:8px">
                <a href="https://mail.google.com/" target="_blank" rel="noopener noreferrer">Abrir Gmail ↗</a>
              </div>
            </div>
            <label class="f">Código de verificación (6 dígitos)
              <input type="text" id="ver-code" placeholder="Ej. ${escapeHtml(pv.code)}" value="${pv.sent ? "" : escapeHtml(pv.code)}" required>
            </label>
            <button class="cta" type="submit">Verificar cuenta y continuar</button>
            <div class="row">
              <button type="button" class="small-link" id="btn-resend-ver">Reenviar correo</button>
              <a href="#registro" data-nav="registro">Cambiar correo</a>
            </div>
          </form>
        </main>
      </div>
    `;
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

    return `
      ${renderThemeButton("theme-float")}
      <div class="auth">
        <aside class="left">
          <div class="brand" data-nav="bienvenida">PlanConect</div>
          <div>
            <h2>Recupera tu acceso en segundos</h2>
            <p>Protege tu cuenta y vuelve rápido a tu calendario editorial de tu ciudad.</p>
            <ul class="pts">
              <li>Verificación rápida por código</li>
              <li>Tu calendario y avances siguen intactos</li>
              <li>Acceso inmediato al confirmar</li>
            </ul>
          </div>
          <div class="mini">
            <b>Tu plan sigue activo</b>
            <div class="r"><span>${escapeHtml(state.business.name)}</span><span class="chip reel">Listo</span></div>
          </div>
        </aside>
        <main class="right">
          <div class="form">${stepBody}</div>
        </main>
      </div>
    `;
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
            ${BUSINESS_TYPES.map((t) => `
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
          <div class="opts" style="margin-top:8px;grid-template-columns:repeat(3,1fr)">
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
    const plan = getActivePlan();
    const posts = plan.posts.slice().sort((a, b) => a.day - b.day);
    const publishedCount = posts.filter((p) => p.status === "Publicada").length;
    const pendingToday = posts.filter((p) => p.isToday && p.status !== "Publicada");
    const todayOrNext = pendingToday[0] || posts.find((p) => p.status !== "Publicada") || posts[0];
    const weekPosts = posts.filter((p) => p.day >= (plan.todayDay || 1)).slice(0, 3);
    const ideasCount = (state.thematicLines || []).reduce((sum, l) => sum + (l.ideas ? l.ideas.length : 3), 0);
    const bookingsCount = Number(state.business.bookingCount || 8);
    const engagementRate = "4,8%";
    const mix = computeStrategyMix(state.business);
    const opp = getWeeklyOpportunity(state.business);
    const userFirst = escapeHtml(state.session.userName || "Camila");
    const donutStyle = `background:conic-gradient(#6F4CE0 0% ${mix.education}%, #E5A6C5 ${mix.education}% ${mix.education + mix.socialProof}%, #F2D8CA ${mix.education + mix.socialProof}% 100%)`;

    return `
      <header class="bt-topbar">
        <div>
          <h1 class="bt-greeting">Buenos días, <span>${userFirst}</span> ✨</h1>
          <p class="lead" style="margin:6px 0 0">Tu estrategia de contenido y nuevas oportunidades, en un solo lugar.</p>
        </div>
        <div class="bt-topbar-tools">
          <button type="button" class="bt-pill-date" data-nav="calendario" title="Ver calendario editorial">📅 ${escapeHtml(plan.monthLabel)} ⌄</button>
          <button type="button" class="bt-icon-btn" id="btn-panel-alerts" title="Ver alertas de tendencias">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <span class="bt-icon-dot"></span>
          </button>
          <button type="button" class="bt-icon-btn" data-nav="mi-negocio" title="Perfil de ${escapeHtml(state.business.name)}">
            <b>${escapeHtml((state.session.userName || "C").charAt(0).toUpperCase())}</b>
          </button>
        </div>
      </header>

      <section class="bt-opp-banner">
        <div class="bt-opp-sparkle">✦</div>
        <div class="bt-opp-copy">
          <span class="bt-opp-tag">${escapeHtml(opp.tag)}</span>
          <h2>${escapeHtml(opp.headline)}</h2>
          <p>${escapeHtml(opp.desc)}</p>
          <button type="button" class="cta sm bt-btn-plum" id="btn-add-opp">📅 Añadir al calendario →</button>
        </div>
        <div class="bt-opp-photo">
          <img src="${opp.img}" alt="${escapeHtml(state.business.type)}">
        </div>
      </section>

      <section class="bt-goal-bar">
        <div class="bt-goal-head">
          <div>
            <b style="font-size:15px;color:#362149">Tu meta de ${escapeHtml(plan.monthLabel.toLowerCase())}: ${bookingsCount} reservas de 15 estimadas</b>
            <span class="hint" style="display:block;margin-top:2px">¡Vas por excelente camino! Publicar hoy te acerca a llenar tu agenda.</span>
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
            ${weekPosts.map((p) => {
              const img = getBeautyImageForPost(p, state.business);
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
            <span class="bt-opp-tag" style="align-self:flex-start;margin:0;background:#FFFFFF;color:#8A2C64">✦ Tu próximo paso</span>
            <h3>${escapeHtml(todayOrNext ? todayOrNext.title : "Crear publicación de hoy")}</h3>
            <p class="lead" style="font-size:13.5px;margin:0">Abre el Copilot estructurado para generar gancho, guion y copy optimizados para reservar citas.</p>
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
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Mi negocio</p>
          <h1>Perfil de ${escapeHtml(b.name)}</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-open-wizard">Asistente inicial</button>
          <button class="cta ghost" type="button" id="btn-adapt-niche">✨ Adaptar generadores a mi rubro</button>
          <button class="cta" type="button" id="btn-save-business">Guardar cambios</button>
        </div>
      </div>
      <p class="lead" style="margin-top:-16px">Actualiza la información de tu marca. El diagnóstico, la estrategia y el generador se adaptan automáticamente.</p>
      <section class="cols">
        <div class="card" style="display:flex;flex-direction:column;gap:18px">
          <h3>Datos del emprendimiento</h3>
          <div>
            <b style="font-size:14px">Logo del negocio</b>
            <div class="logo-upload" style="margin-top:8px">
              <div class="logo-preview" id="mn-logo-preview">${renderLogoContent(b.name)}</div>
              <div class="acts">
                <label class="cta ghost sm" style="cursor:pointer">
                  Subir logo
                  <input type="file" id="mn-logo-input" accept="image/*" style="display:none">
                </label>
                ${b.logoDataUrl ? `<button type="button" class="cta ghost sm" id="mn-logo-clear">Quitar</button>` : ""}
              </div>
            </div>
          </div>
          <label>Nombre del negocio
            <input type="text" id="mn-name" value="${escapeHtml(b.name)}">
          </label>
          <div>
            <b style="font-size:14px">Tipo de negocio</b>
            <div class="opts" style="margin-top:8px">
              ${BUSINESS_TYPES.map((t) => `
                <label class="opt ${b.type === t ? "on" : ""}">
                  <input type="radio" name="mn-type" value="${escapeHtml(t)}" ${b.type === t ? "checked" : ""}>${escapeHtml(t)}
                </label>
              `).join("")}
            </div>
          </div>
          <label>Descripción del negocio
            <textarea id="mn-desc">${escapeHtml(b.description)}</textarea>
          </label>
          <label>Servicios o productos que ofreces
            <input type="text" id="mn-services" value="${escapeHtml(b.services)}">
          </label>
          <label>Ciudad o zona
            <input type="text" id="mn-location" value="${escapeHtml(b.location)}">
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
            <h3>Cuenta y audiencia</h3>
            <label>Tu nombre
              <input type="text" id="mn-user" value="${escapeHtml(state.session.userName)}">
            </label>
            <label>Correo electrónico
              <input type="email" id="mn-email" value="${escapeHtml(state.session.email)}">
            </label>
            <label>Público objetivo
              <input type="text" id="mn-audience" value="${escapeHtml(b.audience)}">
            </label>
            <label>Canal de reserva principal
              <input type="text" id="mn-channel" value="${escapeHtml(b.bookingChannel)}">
            </label>
            <div class="kv"><span>Plan contratado</span><span><b>${escapeHtml(state.subscription)}</b></span></div>
            <div class="acts">
              <button class="cta ghost sm" type="button" data-nav="planes">Cambiar plan</button>
              <button class="cta ghost sm" type="button" id="btn-reset-demo">Restablecer demo</button>
              <button class="cta ghost sm" type="button" id="btn-mn-logout">Cerrar sesión</button>
            </div>
          </div>
          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <h3>Vincular tus redes sociales</h3>
            <p class="hint" style="margin:0">Guarda tus usuarios y enlaces para usarlos en tu vista previa y llamados a la acción.</p>
            <label>
              <span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon("Instagram", 18)} Usuario o URL de Instagram</span>
              <input type="text" id="mn-ig" placeholder="@tunegocio" value="${escapeHtml(b.socialLinks?.instagram || "")}">
            </label>
            <label>
              <span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon("TikTok", 18)} Usuario o URL de TikTok</span>
              <input type="text" id="mn-tt" placeholder="@tunegocio" value="${escapeHtml(b.socialLinks?.tiktok || "")}">
            </label>
            <label>
              <span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon("Facebook", 18)} Página de Facebook</span>
              <input type="text" id="mn-fb" placeholder="Nombre o enlace de página" value="${escapeHtml(b.socialLinks?.facebook || "")}">
            </label>
            <label>
              <span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon("WhatsApp Business", 18)} Número WhatsApp Business</span>
              <input type="text" id="mn-wa" placeholder="+593990000000" value="${escapeHtml(b.socialLinks?.whatsapp || "")}">
            </label>
            <div class="acts">
              <button type="button" class="cta ghost sm" id="btn-test-wa">Probar enlace WhatsApp ↗</button>
            </div>
          </div>
        </div>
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
      <section class="card" style="display:flex;flex-direction:column;gap:18px">
        <div>
          <h3>Análisis de competencia</h3>
          <p class="lead">Anota hasta 3 cuentas similares de tu zona y qué observas en su contenido para detectar oportunidades reales.</p>
          <div class="notice-box" style="margin-top:10px">
            <b>Nota:</b> Instagram y TikTok no permiten leer automáticamente datos de cuentas de terceros solo con escribir su <code>@usuario</code>. Selecciona lo que observas en esas cuentas y PlanConect generará oportunidades para diferenciarte.
          </div>
        </div>
        <div class="grid3" style="margin-top:0">
          ${[0, 1, 2].map((i) => `
            <div style="display:flex;flex-direction:column;gap:8px">
              <label>Competidor ${i + 1}<input type="text" id="comp-${i + 1}" placeholder="@usuario" value="${escapeHtml(d.competitors[i] || "")}"></label>
              <select id="comp-note-${i + 1}">
                ${["Pocas publicaciones educativas", "Solo promociones", "No muestran detrás de cámaras", "No responden rápido por WhatsApp", "Poca constancia"].map((opt) => `
                  <option value="${opt}" ${(d.competitorNotes && d.competitorNotes[i]) === opt ? "selected" : ""}>${opt}</option>
                `).join("")}
              </select>
            </div>
          `).join("")}
        </div>
        <div>
          <button class="cta" type="button" id="btn-analyze-comp">Analizar competencia</button>
        </div>
        <div>
          <h3 style="font-size:18px">Oportunidades detectadas</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${d.competitorInsights.map((ins) => `<div class="idea">${escapeHtml(ins)}</div>`).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function renderEstrategia() {
    const b = state.business;
    const mix = computeStrategyMix(b);
    const trends = getTrendAlertsForBusiness(b);
    const expandedId = state.ui.expandedLineId || null;
    const smartRecs = getNicheProfile(b.type).recommendations;

    return `
      <div class="top">
        <div>
          <p class="eyebrow">El cerebro estratégico · Bento Visual</p>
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
            <div class="bt-donut" style="background:conic-gradient(#6F4CE0 0 ${mix.education}%, #E5A6C5 ${mix.education}% ${mix.education + mix.socialProof}%, #F2D8CA ${mix.education + mix.socialProof}% 100%)">
              <div class="bt-donut-hole">
                <b style="font-size:13px;letter-spacing:-0.02em">${mix.education}/${mix.socialProof}/${mix.sales}</b>
                <span>Mezcla</span>
              </div>
            </div>
            <div class="bt-why-grid" style="flex:1;margin-top:0">
              <div class="bt-why-box">
                <span class="chip car" style="align-self:flex-start">${mix.education}% Educación</span>
                <span class="hint">Tips breves antes de vender.</span>
              </div>
              <div class="bt-why-box">
                <span class="chip his" style="align-self:flex-start">${mix.socialProof}% Prueba social</span>
                <span class="hint">Antes/después que dan confianza.</span>
              </div>
              <div class="bt-why-box">
                <span class="chip reel" style="align-self:flex-start">${mix.sales}% Conversión</span>
                <span class="hint">Cupos con llamado a WhatsApp.</span>
              </div>
            </div>
          </div>
        </div>

        <div class="card bento-span-5" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
          <div>
            <div class="row">
              <p class="eyebrow" style="margin:0">Perfil y diagnóstico</p>
              <button type="button" class="small-link" data-strat-jump="diagnostico">Editar →</button>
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
              <h3 style="margin:0">Temas activos (toca para ver ideas)</h3>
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
            <div class="idea" style="background:#FAF7FD;border:1px solid #ECE3F5;display:flex;flex-direction:column;gap:4px">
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
    const filter = state.ui.calendarFilter || "Todas";
    const showFullMonth = !!state.ui.showFullMonthCal;
    const selectedDay = state.ui.selectedDay || plan.todayDay || 1;
    const selectedPost = plan.posts.find((p) => p.day === selectedDay);
    const streak = detectSalesStreak(plan);
    const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

    const cells = [];
    for (let i = 0; i < (plan.startOffset || 0); i++) {
      cells.push(`<div class="c e"></div>`);
    }
    for (let day = 1; day <= plan.daysInMonth; day++) {
      const post = plan.posts.find((p) => p.day === day);
      const isToday = day === plan.todayDay;
      const isSelected = day === selectedDay;
      const matchesFilter = !post || filter === "Todas" || post.format === filter;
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
            <span style="font-size:10.5px;color:#6B5E78;font-weight:600">${escapeHtml(wf.label)}${isToday ? " · Hoy" : ""}</span>
          </button>
        `);
      } else {
        cells.push(`
          <button type="button" class="${cls.join(" ")}" data-cal-day="${day}">
            <b style="color:#6B6070;font-weight:600">${day}</b>
          </button>
        `);
      }
    }

    const weeklyFiltered = plan.posts
      .slice()
      .sort((a, b) => a.day - b.day)
      .filter((p) => filter === "Todas" || p.format === filter);
    const selWeekday = getWeekdayName(plan, selectedDay);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Planificación visual · Instagram y TikTok</p>
          <h1>${escapeHtml(plan.monthLabel)}</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button type="button" class="cta ghost sm" id="btn-cal-toggle-month">${showFullMonth ? "← Vista con portadas" : "📅 Ver mes completo"}</button>
          <button class="cta ghost sm" type="button" id="btn-cal-regen">Regenerar</button>
          <button class="cta sm" type="button" id="btn-cal-export">Exportar</button>
        </div>
      </div>
      ${streak ? `
        <div class="alert-sat">
          <span><b>Cuidado, corres el riesgo de saturar a tu audiencia.</b> Tienes 3 contenidos de venta seguidos (días ${streak.map((x) => x.day).join(", ")}). Te sugerimos un contenido educativo aquí.</span>
          <button type="button" class="cta sm" id="btn-cal-fix-streak" data-fix-post="${escapeHtml(streak[2].id)}">Cambiar día ${streak[2].day} a Educativo</button>
        </div>
      ` : ""}
      <div class="filters">
        ${["Todas", "Reel", "Carrusel", "Historia", "Foto"].map((f) => `
          <button class="f cal-filter ${filter === f ? "on" : ""}" type="button" data-cal-filter="${f}">${f}</button>
        `).join("")}
      </div>

      ${!showFullMonth ? `
        <section class="bt-week-cal-grid">
          ${weeklyFiltered.map((p) => {
            const wf = getPostWorkflowStatus(p);
            const img = getBeautyImageForPost(p, state.business);
            return `
              <article class="bt-post-card" style="${p.day === selectedDay ? "border-color:#6F4CE0;" : ""}" data-cal-day="${p.day}">
                <div class="bt-post-cover">
                  <img src="${img}" alt="${escapeHtml(p.title)}">
                  <span class="bt-net-badge">${renderSocialIcon(p.network, 14)} ${escapeHtml(p.network)}</span>
                  <span class="bt-status-pill ${wf.cls}">${escapeHtml(wf.label)}</span>
                </div>
                <div class="bt-post-body">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="hint" style="font-weight:700">${escapeHtml(getShortWeekday(p.weekday || getWeekdayName(plan, p.day)))} ${p.day} ${escapeHtml(plan.shortMonth)}</span>
                    <span class="chip ${formatChipClass(p.format)}">${escapeHtml(p.format)}</span>
                  </div>
                  <b>${escapeHtml(p.title)}</b>
                  <span class="hint">${escapeHtml(p.line)}</span>
                  <div class="acts" style="margin-top:6px">
                    <button type="button" class="cta ghost sm" data-cal-cycle-wf="${escapeHtml(p.id)}">Estado</button>
                    <button type="button" class="cta sm" data-open-post-cal="${escapeHtml(p.id)}">Editar</button>
                  </div>
                </div>
              </article>
            `;
          }).join("")}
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
            const previewImg = getBeautyImageForPost(selectedPost, state.business);
            return `
              <div class="top">
                <div>
                  <span class="lbl">Publicación seleccionada</span>
                  <h2 style="margin-top:6px">${escapeHtml(selWeekday)} ${selectedDay} de ${escapeHtml(plan.monthLabel.split(" ")[0].toLowerCase())}</h2>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap">
                  <button class="cta ghost" type="button" id="btn-cal-toggle-status">Estado: ${escapeHtml(wf.label)} ↻</button>
                  <button class="cta ghost" type="button" id="btn-cal-edit-post">Editar día</button>
                  <button class="cta" type="button" id="btn-cal-open-gen">Editar</button>
                </div>
              </div>
              <div class="cols" style="margin-top:16px;align-items:start">
                <div>
                  <div class="kv"><span>Publicación</span><span><b>${escapeHtml(selectedPost.title)}</b></span></div>
                  <div class="kv"><span>Plataforma y formato</span><span style="display:inline-flex;align-items:center;gap:8px">${renderSocialIcon(selectedPost.network, 18)} ${escapeHtml(selectedPost.network)} · <span class="chip ${formatChipClass(selectedPost.format)}">${escapeHtml(selectedPost.format)}</span></span></div>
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
    `;
  }

  function renderGenerador() {
    const plan = getActivePlan();
    const posts = plan.posts.slice().sort((a, b) => a.day - b.day);
    let post = posts.find((p) => p.id === state.ui.activePostId) || posts.find((p) => p.isToday) || posts[0];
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
          <span class="lbl">Copilot Estético · Guion estructurado (0–20 seg)</span>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${(c.guion || []).map((sc, idx) => {
              const slot = idx === 0 ? "0–3 seg · Gancho visual" : idx === 1 ? "3–15 seg · Plano detalle" : "15–20 seg · CTA WhatsApp";
              return `<div class="script-step"><span class="script-time">${slot}</span><span>${escapeHtml(sc)}</span></div>`;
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
    return `
      <div class="top">
        <div>
          <p class="eyebrow">Copilot de Guiones · Listo para publicar</p>
          <h1>${escapeHtml(heading)}</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <select id="gen-post-select" style="width:auto;min-width:220px;height:44px">
            ${posts.map((p) => `<option value="${p.id}" ${p.id === post.id ? "selected" : ""}>${p.day} ${escapeHtml(plan.shortMonth)} · ${escapeHtml(p.title)}</option>`).join("")}
          </select>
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

      ${state.adminData?.aiControl?.killSwitch ? `
        <div class="adm-alert-banner warn">
          <span><b>🛡️ IA en pausa de seguridad:</b> La administración detuvo temporalmente las generaciones automáticas para controlar el consumo de API. Puedes editar todos los bloques manualmente.</span>
        </div>
      ` : ""}

      <section class="cols" style="align-items:start">
        <section class="lgrid" style="grid-template-columns:1fr 1fr">
          ${guionHtml}
          ${renderFieldCard("titulo", "Gancho (0–3 s)", c.titulo)}
          ${renderFieldCard("copy", "Copy + publicación", c.copy)}
          ${renderFieldCard("cta", "CTA (WhatsApp)", c.cta)}
          ${renderFieldCard("hashtags", "Hashtags", c.hashtags)}
          ${recCardHtml}
        </section>
        <div class="card">
          <div class="row" style="margin-bottom:12px">
            <h3 style="margin:0">Vista previa móvil</h3>
            <span class="chip ${formatChipClass(post.format)}">${escapeHtml(post.network)} · ${escapeHtml(post.format)}</span>
          </div>
          <div class="phone">
            <div class="ph-h">
              <span style="display:inline-flex;align-items:center;gap:8px">
                <span class="biz-logo" style="width:26px;height:26px;font-size:10px">${renderLogoContent(state.business.name)}</span>
                <span>${escapeHtml(state.business.socialLinks?.instagram || ("@" + state.business.name.toLowerCase().replace(/\s+/g, "")))}</span>
              </span>
              <span class="chip ${formatChipClass(post.format)}">${escapeHtml(post.format)}</span>
            </div>
            <div class="ph-img">
              <b>${escapeHtml(c.titulo)}</b>
              <span style="font-size:12px">${escapeHtml(c.idea)}</span>
            </div>
            <div class="ph-b">
              <div><b>${escapeHtml(state.business.name.toLowerCase().replace(/\s+/g, ""))}</b> ${escapeHtml(c.copy)}</div>
              <div><b>${escapeHtml(c.cta)}</b></div>
              <i>${escapeHtml(c.hashtags)}</i>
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

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Herramientas visuales · Antes y Después</p>
          <h1>Almacén visual</h1>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <select id="act-new-service" style="width:auto;height:42px">
            <option value="Uñas acrílicas">Uñas acrílicas</option>
            <option value="Salón / Balayage">Salón / Balayage</option>
            <option value="Pestañas efecto rímel">Pestañas efecto rímel</option>
            <option value="Skincare y faciales">Skincare y faciales</option>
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
    const b = state.business;
    const bank = (state.assetsBank || []).slice(0, 2);
    const catalog = b.servicesCatalog || [
      { name: "Servicio estrella", price: "$25" },
      { name: "Tratamiento completo", price: "$45" }
    ];
    return `
      ${renderThemeButton("theme-float")}
      <div class="bio-shell">
        <div class="bio-card">
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px">
            <div class="av" style="width:74px;height:74px;font-size:26px">${renderLogoContent(b.name)}</div>
            <div>
              <h2 style="margin:0;font-size:24px">${escapeHtml(b.name || "Mi Estudio")}</h2>
              <p class="hint" style="margin:4px 0 0">${escapeHtml(b.type)} · ${escapeHtml(b.location || "Ecuador")}</p>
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

          <div>
            <span class="lbl">Resultados reales (Antes y Después)</span>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">
              ${bank.map((item) => `
                <div class="inspo-card" style="box-shadow:none">
                  <div class="inspo-img" style="height:105px"><img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.title)}"></div>
                  <div class="inspo-body" style="padding:8px 10px"><b style="font-size:12px">${escapeHtml(item.title)}</b></div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="row" style="padding-top:8px;border-top:1px solid #EAE4FA">
            <span class="hint">Creado con <b>PlanConect</b></span>
            <a href="#seguimiento" data-nav="seguimiento">Volver al panel</a>
          </div>
        </div>
      </div>
    `;
  }

  function renderSeguimiento() {
    const plan = getActivePlan();
    const posts = plan.posts.slice().sort((a, b) => a.day - b.day);
    const totalViews = posts.reduce((acc, p) => acc + (Number(p.metrics?.views || p.metrics?.reach) || 0), 0);
    const funnel = state.funnel || { linkClicks: 64, whatsappBookings: 19 };
    const linkClicks = Number(funnel.linkClicks || 64);
    const bookingsGot = Number(funnel.whatsappBookings || state.business.bookingCount || 8);
    const bioUrl = `${window.location.origin}${window.location.pathname}#bio`;

    const chartPosts = posts.slice(0, 6).map((p, idx) => ({
      label: `${p.day} ${plan.shortMonth}`,
      views: Number(p.metrics?.views || p.metrics?.reach) || (320 + idx * 95)
    }));
    const maxViews = Math.max(100, ...chartPosts.map((c) => c.views));
    const displayViews = totalViews || chartPosts.reduce((a, c) => a + c.views, 0);
    const maxFunnel = Math.max(10, displayViews, linkClicks, bookingsGot);

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Resultados reales de tu contenido</p>
          <h1>Vistas y citas conseguidas</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" data-nav="bio">Ver mi Link-in-Bio ↗</button>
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
            <span class="hint">Reservas iniciadas desde redes y Link-in-Bio</span>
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
              <span class="bt-vchart-val">${displayViews.toLocaleString("es-EC")}</span>
              <div class="bt-vchart-bar" style="height:${Math.max(24, Math.round((displayViews / maxFunnel) * 100))}%"></div>
              <span class="bt-vchart-lbl">Vistas</span>
            </div>
            <div class="bt-vchart-col">
              <span class="bt-vchart-val">${linkClicks}</span>
              <div class="bt-vchart-bar rose" style="height:${Math.max(22, Math.round((linkClicks / maxFunnel) * 100))}%"></div>
              <span class="bt-vchart-lbl">Link-in-Bio</span>
            </div>
            <div class="bt-vchart-col">
              <span class="bt-vchart-val">${bookingsGot}</span>
              <div class="bt-vchart-bar" style="height:${Math.max(16, Math.round((bookingsGot / maxFunnel) * 100))}%"></div>
              <span class="bt-vchart-lbl">Citas</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
        <div>
          <h3 style="margin:0 0 4px">Tu enlace Link-in-Bio para Instagram y TikTok</h3>
          <p class="hint" style="margin:0">Pégalo en tu biografía para recibir citas por WhatsApp: <code>${escapeHtml(bioUrl)}</code></p>
        </div>
        <div class="acts">
          <button type="button" class="cta ghost sm" id="btn-seg-copy-bio">Copiar enlace</button>
          <button type="button" class="cta sm" data-nav="bio">Abrir vista previa</button>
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
    const cards = getPlansCatalog();
    const checkSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;

    return `
      <div class="top">
        <div>
          <p class="eyebrow">Planes y precios</p>
          <h1>Elige el plan para tu negocio</h1>
        </div>
      </div>
      <p class="lead" style="margin-top:-16px">Plan activo actual: <b>${escapeHtml(displayPlanName(state.subscription))}</b>.</p>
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
                ${isCurrent ? "Plan activo" : escapeHtml(c.btnText)}
              </button>
            </div>
          `;
        }).join("")}
      </section>
      <section class="card">
        <h3>Comparación rápida</h3>
        <div style="overflow-x:auto">
          <table class="tbl">
            <thead><tr><th>Incluye</th><th>Free ($${getPlanPrice("Gratis")})</th><th>Básico ($${getPlanPrice("Básico")})</th><th>Emprendedor ($${getPlanPrice("Pro")})</th><th>Premium ($${getPlanPrice("Premium")})</th></tr></thead>
            <tbody>
              <tr><td><b>Ideas al mes</b></td><td>8</td><td>20</td><td>40</td><td>80</td></tr>
              <tr><td><b>Copys con IA</b></td><td>4</td><td>12</td><td>20</td><td>40</td></tr>
              <tr><td><b>Guiones Reels</b></td><td>—</td><td>4</td><td>8</td><td>16</td></tr>
              <tr><td><b>Redes</b></td><td>1</td><td>2</td><td>3</td><td>5</td></tr>
              <tr><td><b>Exportar</b></td><td>—</td><td>PDF</td><td>PDF y Excel</td><td>PDF y Excel</td></tr>
              <tr><td><b>Seguimiento</b></td><td>—</td><td>—</td><td>—</td><td>Sí</td></tr>
            </tbody>
          </table>
        </div>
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
          <p class="lead">Esta sección solo está disponible para la administradora de PlanConect.</p>
          <div style="margin-top:16px">
            <button class="cta" type="button" data-nav="panel">Volver a Inicio</button>
          </div>
        </section>
      `;
    }

    const adm = state.adminData;
    const accounts = adm.accounts || [];
    const activeAccounts = accounts.filter((a) => a.status === "Activo" || a.status === "En Prueba");
    const payingAccounts = accounts.filter((a) => !["Cancelado", "Suspendido"].includes(a.status) && getPlanPrice(a.plan) > 0);
    const mrr = payingAccounts.reduce((sum, a) => sum + getPlanPrice(a.plan), 0);
    const arr = mrr * 12;
    const canceledCount = accounts.filter((a) => a.status === "Cancelado" || a.status === "Suspendido").length;
    const baselineChurn = Number((adm.churnHistory || []).slice(-1)[0]?.rate || 3.5);
    const liveChurnPct = canceledCount > 0 && accounts.length
      ? Number(Math.max(baselineChurn, (canceledCount / accounts.length) * 100 * 0.35).toFixed(1))
      : baselineChurn;
    const getAccTokens = (a, idx) => Number(a.tokensUsed !== undefined ? a.tokensUsed : ([18400, 34200, 9800, 84500, 5200, 14600, 4100][idx] || 4800));
    const getAccScripts = (a, idx) => Number(a.scriptsCount !== undefined ? a.scriptsCount : ([26, 48, 14, 129, 7, 19, 6][idx] || 8));
    const churnAlert = liveChurnPct > 5;
    const aiSpend = Number(adm.aiControl?.apiSpendMonthUsd || 6.45);
    const grossMarginPct = mrr > 0 ? Math.max(0, Math.min(99.5, ((mrr - aiSpend) / mrr) * 100)) : 85;
    const avgArpu = payingAccounts.length ? mrr / payingAccounts.length : 10;
    const ltv = liveChurnPct > 0 ? (avgArpu / (liveChurnPct / 100)) : avgArpu * 18;
    const cac = Number(adm.cacEstimate || 14);
    const paidList = adm.payments.filter((p) => p.status === "Pagado");
    const failedOrPending = adm.payments.filter((p) => p.status !== "Pagado");

    let tab = state.ui.adminTab || "general";
    if (tab === "pagos") tab = "financiero";
    if (tab === "negocios" || tab === "cambios" || tab === "config") tab = "usuarios";

    const payFilter = state.ui.adminPayFilter || "Todos";
    const userStatusFilter = state.ui.adminUserStatusFilter || "Todos";
    const ticketFilter = state.ui.adminTicketFilter || "Todos";
    const query = (state.ui.adminSearch || "").trim().toLowerCase();

    const filteredPayments = adm.payments.filter((p) => {
      const okStatus = payFilter === "Todos" || (payFilter === "Rechazado" ? (p.status === "Rechazado" || p.status === "Vencido") : p.status === payFilter);
      const okQuery = !query || p.businessName.toLowerCase().includes(query) || p.id.toLowerCase().includes(query) || (p.invoice || "").toLowerCase().includes(query);
      return okStatus && okQuery;
    });

    const filteredAccounts = accounts.filter((a) => {
      const okSt = userStatusFilter === "Todos" || a.status === userStatusFilter;
      const okQ = !query || a.businessName.toLowerCase().includes(query) || a.owner.toLowerCase().includes(query) || a.email.toLowerCase().includes(query) || (a.type || "").toLowerCase().includes(query);
      return okSt && okQ;
    });

    const churnSeries = (adm.churnHistory || []).map((pt, idx, arrList) =>
      idx === arrList.length - 1 ? { month: pt.month, rate: liveChurnPct } : pt
    );
    const weekly = adm.aiControl?.weeklyComparison || [];
    const maxWeeklyRev = Math.max(20, ...weekly.map((w) => Number(w.rev || 0)));
    const nicheCounts = {};
    accounts.forEach((a) => {
      const key = a.type || "Belleza";
      nicheCounts[key] = (nicheCounts[key] || 0) + 1;
    });
    const nicheEntries = Object.entries(nicheCounts).sort((a, b) => b[1] - a[1]);

    const adminHeaderMap = {
      general: { eyebrow: "Centro de Comando SaaS · Operación Lean", title: "Dashboard General" },
      financiero: { eyebrow: "Administración · Módulo Financiero", title: "Finanzas y Pasarela" },
      ia: { eyebrow: "Administración · Control de Infraestructura", title: "Costos IA y Tokens" },
      usuarios: { eyebrow: "Administración · Control del Cliente", title: "Usuarios, Nichos y Tendencias" },
      soporte: { eyebrow: "Administración · Atención y Retención", title: "Soporte y Cancelaciones" }
    };
    const admHead = adminHeaderMap[tab] || adminHeaderMap.general;

    let tabHtml = "";
    if (tab === "general") {
      const openTicketsCount = (adm.supportTickets || []).filter((t) => t.status !== "Resuelto").length;
      tabHtml = `
        <section class="kpi-grid">
          <div class="kpi-card">
            <span class="lbl">MRR / ARR proyectado</span>
            <span class="kpi-val">$${mrr.toFixed(0)}</span>
            <span class="hint">ARR $${arr.toFixed(0)} · ${paidList.length} cobros confirmados</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Churn Rate mensual</span>
            <span class="kpi-val" style="color:${churnAlert ? "#C73E5F" : "inherit"}">${liveChurnPct.toFixed(1)}%</span>
            <span class="hint">${churnAlert ? "⚠ Supera umbral 5% tesis" : "✓ Dentro de meta (< 5% tesis)"}</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Margen bruto (Meta 85%)</span>
            <span class="kpi-val">${grossMarginPct.toFixed(1)}%</span>
            <span class="hint">API $${aiSpend.toFixed(2)}/mes · ${adm.aiControl?.killSwitch ? "IA pausada" : "IA activa"}</span>
          </div>
          <div class="kpi-card">
            <span class="lbl">Suscriptores y LTV</span>
            <span class="kpi-val">${activeAccounts.length}/${accounts.length}</span>
            <span class="hint">LTV $${ltv.toFixed(0)} · LTV:CAC ${(ltv / cac).toFixed(1)}x</span>
          </div>
        </section>

        <div class="adm-alert-banner ${churnAlert ? "warn" : ""}">
          <span>
            ${churnAlert
              ? `<b>⚠ Alerta de Churn Rate (${liveChurnPct.toFixed(1)}%):</b> Supera el umbral máximo del 5% proyectado en la tesis.`
              : `<b>✓ Salud SaaS óptima:</b> Churn en ${liveChurnPct.toFixed(1)}% (&lt; 5% tesis), margen bruto en ${grossMarginPct.toFixed(1)}% y ${openTicketsCount} ticket(s) abierto(s).`}
          </span>
          <span class="chip ${churnAlert ? "pend" : "ok"}">${churnAlert ? "Requiere acción" : "Bajo control"}</span>
        </div>

        <section class="cols">
          <div class="card adm-chart-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Monitoreo de Churn Rate vs Meta Tesis (5%)</h3>
                <p class="hint" style="margin:4px 0 0">Cancelaciones mensuales sobre base activa</p>
              </div>
              <button type="button" class="small-link" data-adm-nav="financiero">Ver cobros →</button>
            </div>
            <div class="churn-chart">
              <div class="churn-limit-line"><span>Límite tesis: 5.0%</span></div>
              ${churnSeries.map((pt) => {
                const h = Math.min(130, Math.max(18, Math.round(pt.rate * 13)));
                const isOver = pt.rate > 5;
                return `
                  <div class="churn-col">
                    <span class="churn-val">${pt.rate.toFixed(1)}%</span>
                    <div class="churn-bar ${isOver ? "danger" : "ok"}" style="height:${h}px"></div>
                    <span class="churn-lbl">${escapeHtml(pt.month)}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="card adm-chart-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Ingresos vs Costo API (IA)</h3>
                <p class="hint" style="margin:4px 0 0">Protección del margen bruto del 85%</p>
              </div>
              <button type="button" class="small-link" data-adm-nav="ia">Control tokens →</button>
            </div>
            <div class="dual-chart">
              ${weekly.map((w) => {
                const rh = Math.max(16, Math.round((Number(w.rev) / maxWeeklyRev) * 105));
                const ch = Math.max(8, Math.round((Number(w.cost) / maxWeeklyRev) * 105));
                return `
                  <div class="dual-col">
                    <div class="dual-pair">
                      <div class="dual-bar-rev" style="height:${rh}px"></div>
                      <div class="dual-bar-cost" style="height:${ch}px"></div>
                    </div>
                    <span class="churn-lbl">${escapeHtml(w.label)} · $${w.rev} / $${w.cost}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </section>

        <section class="card">
          <h3 style="margin:0 0 6px">Cuadro de gestión operativa (resumen ejecutivo)</h3>
          <p class="lead" style="font-size:14px;margin:0 0 14px">Relación directa entre los indicadores monitoreados y las decisiones de negocio.</p>
          <div style="overflow-x:auto">
            <table class="tbl">
              <thead>
                <tr><th>Módulo del Admin</th><th>Datos que controla</th><th>Decisión de negocio que permite tomar</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>💵 Financiero</b></td>
                  <td>MRR, Churn Rate, LTV</td>
                  <td>Saber cuándo el negocio es rentable y si se puede invertir más en publicidad (CAC).</td>
                </tr>
                <tr>
                  <td><b>🤖 Tecnológico</b></td>
                  <td>Gasto de API / Tokens</td>
                  <td>Ajustar los límites de generación de guiones en los planes para proteger el margen bruto (85%).</td>
                </tr>
                <tr>
                  <td><b>👤 Estratégico</b></td>
                  <td>Nichos más registrados</td>
                  <td>Identificar qué sector (ej. manicuristas vs lashistas) usa más la app para enfocar allí los esfuerzos de marketing.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (tab === "financiero") {
      tabHtml = `
        <div class="adm-alert-banner ${churnAlert ? "warn" : ""}">
          <span>
            ${churnAlert
              ? `<b>⚠ Alerta de Churn Rate (${liveChurnPct.toFixed(1)}%):</b> Supera el umbral máximo del 5% proyectado en la tesis. Activa campañas de retención y revisa las encuestas de cancelación.`
              : `<b>✓ Churn Rate saludable (${liveChurnPct.toFixed(1)}%):</b> Por debajo del límite máximo del 5% proyectado en la tesis. Crecimiento neto positivo de suscriptores (+18.4%).`}
          </span>
          <span class="chip ${churnAlert ? "pend" : "ok"}">${churnAlert ? "Requiere acción" : "Bajo control (< 5%)"}</span>
        </div>

        <section class="cols">
          <div class="card adm-chart-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Monitoreo de Churn Rate vs Meta Tesis (5%)</h3>
                <p class="hint" style="margin:4px 0 0">Cancelaciones mensuales sobre base activa</p>
              </div>
              <span class="chip ${churnAlert ? "pend" : "ok"}">Actual: ${liveChurnPct.toFixed(1)}%</span>
            </div>
            <div class="churn-chart">
              <div class="churn-limit-line"><span>Límite tesis: 5.0%</span></div>
              ${churnSeries.map((pt) => {
                const h = Math.min(130, Math.max(18, Math.round(pt.rate * 13)));
                const isOver = pt.rate > 5;
                return `
                  <div class="churn-col">
                    <span class="churn-val">${pt.rate.toFixed(1)}%</span>
                    <div class="churn-bar ${isOver ? "danger" : "ok"}" style="height:${h}px"></div>
                    <span class="churn-lbl">${escapeHtml(pt.month)}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Salud financiera y tarifas</h3>
            <div class="kv"><span>Ingresos anuales proyectados (ARR)</span><span><b>$${arr.toFixed(0)} USD</b></span></div>
            <div class="kv"><span>LTV promedio por clienta</span><span><b>$${ltv.toFixed(0)} USD</b></span></div>
            <div class="kv"><span>Relación LTV : CAC ($${cac} CAC)</span><span><b>${(ltv / cac).toFixed(1)}x</b></span></div>
            <div class="kv"><span>Alertas de pagos rechazados / pend.</span><span><b>${failedOrPending.length} por recuperar</b></span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
              <label style="font-size:12px">Básico ($)<input type="number" id="adm-p-basico" value="${adm.planPrices["Básico"]}" min="0" style="height:38px"></label>
              <label style="font-size:12px">Emprendedor ($)<input type="number" id="adm-p-pro" value="${adm.planPrices.Pro}" min="0" style="height:38px"></label>
              <label style="font-size:12px">Premium ($)<input type="number" id="adm-p-premium" value="${adm.planPrices.Premium}" min="0" style="height:38px"></label>
              <label style="font-size:12px">Gratis ($)<input type="number" id="adm-p-gratis" value="${adm.planPrices.Gratis}" min="0" style="height:38px"></label>
            </div>
            <div class="acts" style="margin-top:4px">
              <button type="button" class="cta sm" id="btn-adm-save-prices">Guardar tarifas</button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="admin-toolbar">
            <div>
              <h3 style="margin:0">Control de pasarela de pagos y recuperación (Dunning)</h3>
              <p class="hint" style="margin:4px 0 0">Historial de transacciones, facturas emitidas y cobros rechazados o vencidos</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
              <div class="filters">
                ${["Todos", "Pagado", "Pendiente", "Rechazado"].map((st) => `
                  <button type="button" class="f ${payFilter === st ? "on" : ""}" data-adm-pfilter="${st}">${st}</button>
                `).join("")}
              </div>
              <input type="text" id="adm-search" class="admin-search" placeholder="Buscar factura o negocio..." value="${escapeHtml(state.ui.adminSearch || "")}">
            </div>
          </div>
          <div style="overflow-x:auto">
            <table class="tbl">
              <thead>
                <tr><th>Factura / ID</th><th>Fecha</th><th>Negocio</th><th>Plan</th><th>Monto</th><th>Método</th><th>Estado</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                ${filteredPayments.map((p) => `
                  <tr>
                    <td><b>${escapeHtml(p.invoice || p.id)}</b><br><span class="hint">${escapeHtml(p.id)}</span></td>
                    <td>${escapeHtml(p.date)}</td>
                    <td>${escapeHtml(p.businessName)}</td>
                    <td><span class="chip ${p.plan === "Pro" || p.plan === "Premium" ? "reel" : "car"}">${escapeHtml(displayPlanName(p.plan))}</span></td>
                    <td><b>$${Number(p.amount).toFixed(2)}</b></td>
                    <td>${escapeHtml(p.method)}</td>
                    <td><span class="chip ${p.status === "Pagado" ? "ok" : "pend"}">${escapeHtml(p.status)}</span></td>
                    <td>
                      <div class="acts">
                        <button type="button" class="cta ghost sm" data-adm-toggle-pay="${escapeHtml(p.id)}">${p.status === "Pagado" ? "Marcar pend." : "Confirmar"}</button>
                        ${p.status !== "Pagado" ? `<button type="button" class="cta sm" data-adm-dunning="${escapeHtml(p.id)}">Recuperar (Dunning)</button>` : ""}
                        <button type="button" class="cta ghost sm" data-adm-receipt="${escapeHtml(p.id)}">Factura</button>
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (tab === "ia") {
      const killOn = !!adm.aiControl?.killSwitch;
      const totalTokens = accounts.reduce((s, a, idx) => s + getAccTokens(a, idx), 0);
      const totalScripts = accounts.reduce((s, a, idx) => s + getAccScripts(a, idx), 0);
      const sortedUsage = accounts
        .map((a, idx) => ({ ...a, _tokens: getAccTokens(a, idx), _scripts: getAccScripts(a, idx) }))
        .sort((a, b) => b._tokens - a._tokens);
      const weekly = adm.aiControl?.weeklyComparison || [];
      const maxWeeklyRev = Math.max(20, ...weekly.map((w) => Number(w.rev || 0)));

      tabHtml = `
        <div class="kill-switch-card ${killOn ? "armed" : ""}">
          <div>
            <p class="eyebrow" style="margin-bottom:4px">Interruptor de seguridad (Kill Switch)</p>
            <h3 style="margin:0">${killOn ? "🛑 Generación con IA pausada globalmente" : "🟢 Motor de IA operativo (OpenAI / Gemini)"}</h3>
            <p class="lead" style="margin:4px 0 0;font-size:14px">${killOn
              ? "Las solicitudes automáticas en el Copilot de Guiones están detenidas para proteger tu presupuesto."
              : "Actívalo en cualquier momento si detectas picos anómalos de costo o abuso de bots."}</p>
          </div>
          <div style="display:flex;align-items:center;gap:12px">
            <span style="font-size:13px;font-weight:700">${killOn ? "Pausado" : "Activo"}</span>
            <button type="button" class="sw danger ${killOn ? "on" : ""}" id="btn-adm-kill-switch" aria-label="Interruptor Kill Switch de IA"></button>
          </div>
        </div>

        <section class="cols">
          <div class="card adm-chart-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">Gasto API vs Ingresos por suscripción</h3>
                <p class="hint" style="margin:4px 0 0">Comparativa semanal del mes actual (USD)</p>
              </div>
              <div style="display:flex;gap:10px;font-size:12px">
                <span><b style="color:#6F4CE0">■</b> Ingresos</span>
                <span><b style="color:#F080A8">■</b> Costo API</span>
              </div>
            </div>
            <div class="dual-chart">
              ${weekly.map((w) => {
                const rh = Math.max(16, Math.round((Number(w.rev) / maxWeeklyRev) * 105));
                const ch = Math.max(8, Math.round((Number(w.cost) / maxWeeklyRev) * 105));
                return `
                  <div class="dual-col">
                    <div class="dual-pair">
                      <div class="dual-bar-rev" style="height:${rh}px" title="Ingresos $${w.rev}"></div>
                      <div class="dual-bar-cost" style="height:${ch}px" title="Costo API $${w.cost}"></div>
                    </div>
                    <span class="churn-lbl">${escapeHtml(w.label)} · $${w.rev} / $${w.cost}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Margen bruto e infraestructura</h3>
            <div class="pb"><i style="width:${Math.round(grossMarginPct)}%"></i></div>
            <div class="kv"><span>Margen bruto actual</span><span><b>${grossMarginPct.toFixed(1)}%</b> (Meta tesis: ≥ 85%)</span></div>
            <div class="kv"><span>Gasto API acumulado (mes)</span><span><b>$${aiSpend.toFixed(2)}</b> / $${Number(adm.aiControl?.monthlyBudgetUsd || 18).toFixed(0)} presupuesto</span></div>
            <div class="kv"><span>Tokens consumidos totales</span><span><b>${totalTokens.toLocaleString("es-EC")}</b></span></div>
            <div class="kv"><span>Guiones generados este mes</span><span><b>${totalScripts} guiones</b></span></div>
          </div>
        </section>

        <section class="card">
          <div class="admin-toolbar">
            <div>
              <h3 style="margin:0">Consumo de tokens por usuario (prevención de abuso)</h3>
              <p class="hint" style="margin:4px 0 0">Ordenado de mayor a menor consumo para detectar generación masiva</p>
            </div>
          </div>
          <div style="overflow-x:auto">
            <table class="tbl">
              <thead>
                <tr><th>Negocio</th><th>Plan</th><th>Guiones</th><th>Tokens usados</th><th>Costo est.</th><th>Riesgo</th><th>Control</th></tr>
              </thead>
              <tbody>
                ${sortedUsage.map((a) => {
                  const tk = a._tokens;
                  const cost = (tk / 1000) * 0.0025;
                  const highRisk = tk >= 50000;
                  const medRisk = tk >= 25000 && tk < 50000;
                  return `
                    <tr>
                      <td><b>${escapeHtml(a.businessName)}</b><br><span class="hint">${escapeHtml(a.owner)}</span></td>
                      <td><span class="chip car">${escapeHtml(displayPlanName(a.plan))}</span></td>
                      <td>${a._scripts}</td>
                      <td><b>${tk.toLocaleString("es-EC")}</b></td>
                      <td>$${cost.toFixed(2)}</td>
                      <td><span class="chip ${highRisk ? "pend" : medRisk ? "his" : "ok"}">${highRisk ? "⚠ Anómalo / Masivo" : medRisk ? "Alto" : "Normal"}</span></td>
                      <td>
                        <button type="button" class="cta ghost sm" data-adm-limit-ai="${escapeHtml(a.id)}">${a.aiLimited ? "Reactivar IA" : "Limitar IA"}</button>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (tab === "usuarios") {
      const nicheCounts = {};
      accounts.forEach((a) => {
        const key = a.type || "Belleza";
        nicheCounts[key] = (nicheCounts[key] || 0) + 1;
      });
      const nicheEntries = Object.entries(nicheCounts).sort((a, b) => b[1] - a[1]);
      const coupons = adm.coupons || [];
      const trends = adm.seedTrends || [];

      tabHtml = `
        <section class="cols">
          <div class="card">
            <h3 style="margin-top:0">Nichos más registrados</h3>
            <p class="lead" style="font-size:14px;margin-bottom:14px">Identifica qué sector usa más PlanConect para enfocar campañas de adquisición.</p>
            <div class="niche-list">
              ${nicheEntries.map(([niche, cnt]) => {
                const pct = Math.round((cnt / Math.max(1, accounts.length)) * 100);
                return `
                  <div class="niche-row">
                    <b>${escapeHtml(niche)}</b>
                    <div class="niche-track"><div class="niche-fill" style="width:${pct}%"></div></div>
                    <span style="text-align:right"><b>${cnt}</b> (${pct}%)</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Editor de promociones y cupones</h3>
            <p class="hint" style="margin:0">Códigos de descuento temporales para alianzas (ej. escuelas de estética)</p>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${coupons.map((cp) => `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border:1px solid #EAE4FA;border-radius:12px">
                  <div>
                    <span class="coupon-pill">${escapeHtml(cp.code)}</span>
                    <b style="margin-left:8px">-${cp.discountPct}%</b>
                    <div class="hint" style="margin-top:4px">${escapeHtml(cp.partner)} · Vence: ${escapeHtml(cp.expires)} · Usos: ${cp.uses}</div>
                  </div>
                  <div class="acts">
                    <button type="button" class="cta ghost sm" data-adm-toggle-coupon="${escapeHtml(cp.id)}">${cp.active ? "Pausar" : "Activar"}</button>
                    <button type="button" class="cta ghost sm" data-adm-del-coupon="${escapeHtml(cp.id)}">Quitar</button>
                  </div>
                </div>
              `).join("")}
            </div>
            <div style="display:grid;grid-template-columns:1fr 90px 1fr;gap:8px;margin-top:4px">
              <input type="text" id="cp-code" placeholder="Ej. ACADEMIA20" style="height:40px">
              <input type="number" id="cp-pct" placeholder="% desc" value="20" min="5" max="90" style="height:40px">
              <input type="text" id="cp-partner" placeholder="Alianza / campaña" style="height:40px">
            </div>
            <div><button type="button" class="cta sm" id="btn-adm-add-coupon">+ Crear cupón</button></div>
          </div>
        </section>

        <section class="card">
          <div class="admin-toolbar">
            <div>
              <h3 style="margin:0">CRM de suscriptores y nichos (${filteredAccounts.length})</h3>
              <p class="hint" style="margin:4px 0 0">Gestiona plan, estado y nicho específico de cada profesional</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <div class="filters">
                ${["Todos", "Activo", "En Prueba", "Cancelado", "Pendiente de pago"].map((st) => `
                  <button type="button" class="f ${userStatusFilter === st ? "on" : ""}" data-adm-ufilter="${st}">${st}</button>
                `).join("")}
              </div>
              <input type="text" id="adm-search" class="admin-search" placeholder="Buscar negocio, nicho..." value="${escapeHtml(state.ui.adminSearch || "")}">
              <button type="button" class="cta sm" id="btn-adm-add-biz">+ Agregar suscriptor</button>
            </div>
          </div>
          <div style="overflow-x:auto">
            <table class="tbl">
              <thead>
                <tr><th>Negocio / Nicho</th><th>Responsable</th><th>Correo</th><th>Plan</th><th>Estado</th><th>Renovación</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                ${filteredAccounts.map((a) => `
                  <tr>
                    <td><b>${escapeHtml(a.businessName)}</b><br><span class="chip his" style="margin-top:4px">${escapeHtml(a.type)}</span></td>
                    <td>${escapeHtml(a.owner)}</td>
                    <td>${escapeHtml(a.email)}</td>
                    <td>
                      <select data-adm-acc-plan="${escapeHtml(a.id)}" style="height:36px;min-width:130px">
                        ${["Gratis", "Básico", "Pro", "Premium"].map((pl) => `<option value="${pl}" ${a.plan === pl ? "selected" : ""}>${escapeHtml(displayPlanName(pl))} ($${getPlanPrice(pl)})</option>`).join("")}
                      </select>
                    </td>
                    <td>
                      <select data-adm-acc-status="${escapeHtml(a.id)}" style="height:36px;min-width:135px">
                        ${["Activo", "En Prueba", "Pendiente de pago", "Cancelado", "Suspendido"].map((st) => `<option value="${st}" ${a.status === st ? "selected" : ""}>${st}</option>`).join("")}
                      </select>
                    </td>
                    <td>${escapeHtml(a.renewalDate)}</td>
                    <td>
                      <button type="button" class="cta ghost sm" data-adm-charge="${escapeHtml(a.id)}">Cobrar</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="cols">
          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Gestor de contenido semilla y tendencias</h3>
            <p class="hint" style="margin:0">Las tendencias activas aquí se muestran en tiempo real en <b>Mi Estrategia → Estrategia y tendencias</b> de las usuarias.</p>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${trends.map((tr) => `
                <div style="padding:10px 12px;border:1px solid #EAE4FA;border-radius:12px;display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
                  <div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                      <span class="chip reel">${escapeHtml(tr.niche)}</span>
                      <span class="chip car">${escapeHtml(tr.tag)}</span>
                    </div>
                    <b>${escapeHtml(tr.title)}</b>
                    <div class="hint" style="margin-top:3px">${escapeHtml(tr.action)}</div>
                  </div>
                  <div class="acts">
                    <button type="button" class="cta ghost sm" data-adm-toggle-trend="${escapeHtml(tr.id)}">${tr.active !== false ? "Visible" : "Oculta"}</button>
                    <button type="button" class="cta ghost sm" data-adm-del-trend="${escapeHtml(tr.id)}">Eliminar</button>
                  </div>
                </div>
              `).join("")}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <select id="tr-niche" style="height:40px">
                <option value="Todos">Todos los nichos</option>
                <option value="Salón de belleza">Salón de belleza</option>
                <option value="Uñas y estética">Uñas y estética</option>
                <option value="Pestañas">Pestañas</option>
                <option value="Skincare">Skincare</option>
                <option value="Barbería">Barbería</option>
              </select>
              <input type="text" id="tr-tag" placeholder="Etiqueta (ej. Audio viral · 15 s)" style="height:40px">
            </div>
            <input type="text" id="tr-title" placeholder="Gancho o tendencia de la semana..." style="height:40px">
            <input type="text" id="tr-action" placeholder="Cómo grabarlo (plano, duración y CTA)..." style="height:40px">
            <div><button type="button" class="cta sm" id="btn-adm-add-trend">+ Publicar tendencia</button></div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px">
            <h3 style="margin:0">Integraciones, métodos de cobro y MySQL</h3>
            <div>
              <b style="font-size:13px">Métodos de cobro habilitados</b>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
                ${["Transferencia bancaria", "Deuna / PayPhone", "Tarjeta"].map((m) => `
                  <label class="opt ${adm.paymentMethods.includes(m) ? "on" : ""}">
                    <input type="checkbox" class="adm-pm-chk" value="${escapeHtml(m)}" ${adm.paymentMethods.includes(m) ? "checked" : ""}>${escapeHtml(m)}
                  </label>
                `).join("")}
              </div>
            </div>
            <label style="font-size:13px">Google OAuth Client ID<input type="text" id="adm-int-gclient" value="${escapeHtml(adm.integrations?.googleClientId || "")}" style="height:38px"></label>
            <label style="font-size:13px">Correo remitente (Hostinger)<input type="email" id="adm-int-from" value="${escapeHtml(adm.integrations?.fromEmail || "")}" style="height:38px"></label>
            <input type="hidden" id="adm-int-ejs-svc" value="${escapeHtml(adm.integrations?.emailjsServiceId || "")}">
            <input type="hidden" id="adm-int-ejs-tpl" value="${escapeHtml(adm.integrations?.emailjsTemplateId || "")}">
            <input type="hidden" id="adm-int-ejs-pub" value="${escapeHtml(adm.integrations?.emailjsPublicKey || "")}">
            <div class="notice-box" style="margin:0;font-size:13px">
              <b>MySQL Hostinger:</b> ${escapeHtml(runtimeDbStatus.detail || "Sin verificar")}
            </div>
            <div class="acts">
              <button type="button" class="cta sm" id="btn-adm-save-int">Guardar integraciones</button>
              <button type="button" class="cta ghost sm" id="btn-adm-check-db">Probar BD</button>
              <button type="button" class="cta ghost sm" id="btn-adm-sync-db">Sincronizar</button>
            </div>
          </div>
        </section>
      `;
    } else {
      const tickets = adm.supportTickets || [];
      const filteredTickets = tickets.filter((t) => ticketFilter === "Todos" || t.status === ticketFilter);
      const surveys = adm.cancellationSurveys || [];
      const reasonCounts = {};
      surveys.forEach((s) => {
        reasonCounts[s.reason] = (reasonCounts[s.reason] || 0) + 1;
      });
      const reasonEntries = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]);

      tabHtml = `
        <section class="cols">
          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <div class="admin-toolbar" style="margin-bottom:0">
              <div>
                <h3 style="margin:0">Buzón de soporte integrado (${filteredTickets.length})</h3>
                <p class="hint" style="margin:4px 0 0">Tickets de facturación y soporte técnico de estilistas</p>
              </div>
              <div class="filters">
                ${["Todos", "Abierto", "En revisión", "Resuelto"].map((st) => `
                  <button type="button" class="f ${ticketFilter === st ? "on" : ""}" data-adm-tfilter="${st}">${st}</button>
                `).join("")}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px">
              ${filteredTickets.map((t) => `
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
                  ${t.reply ? `<div class="tip" style="margin:0"><b>Tu respuesta:</b> ${escapeHtml(t.reply)}</div>` : ""}
                  <div style="display:flex;gap:8px">
                    <input type="text" id="tck-reply-${escapeHtml(t.id)}" placeholder="Escribir respuesta para ${escapeHtml(t.owner)}..." value="${escapeHtml(t.reply || "")}" style="height:38px">
                    <button type="button" class="cta sm" data-adm-reply-ticket="${escapeHtml(t.id)}">Responder</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <div>
              <h3 style="margin:0">Encuestas de cancelación</h3>
              <p class="lead" style="font-size:14px;margin:4px 0 0">Motivos recopilados automáticamente al bajar de plan para ajustar el Customer Journey.</p>
            </div>
            <div class="niche-list">
              ${reasonEntries.map(([reason, cnt]) => {
                const pct = Math.round((cnt / Math.max(1, surveys.length)) * 100);
                return `
                  <div class="niche-row">
                    <span>${escapeHtml(reason)}</span>
                    <div class="niche-track"><div class="niche-fill" style="width:${pct}%"></div></div>
                    <span style="text-align:right"><b>${pct}%</b></span>
                  </div>
                `;
              }).join("")}
            </div>
            <div style="overflow-x:auto">
              <table class="tbl">
                <thead><tr><th>Fecha</th><th>Negocio / Plan</th><th>Motivo principal</th></tr></thead>
                <tbody>
                  ${surveys.map((s) => `
                    <tr>
                      <td>${escapeHtml(s.date)}</td>
                      <td><b>${escapeHtml(s.businessName)}</b><br><span class="hint">Ex ${escapeHtml(displayPlanName(s.plan))}</span></td>
                      <td><b>${escapeHtml(s.reason)}</b>${s.detail ? `<br><span class="hint">${escapeHtml(s.detail)}</span>` : ""}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      `;
    }

    return `
      <div class="top">
        <div>
          <p class="eyebrow">${escapeHtml(admHead.eyebrow)}</p>
          <h1>${escapeHtml(admHead.title)}</h1>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button class="cta ghost" type="button" id="btn-adm-export">Exportar reporte (.csv)</button>
          <button class="cta" type="button" id="btn-adm-new-pay">+ Registrar pago</button>
        </div>
      </div>

      ${tabHtml}
    `;
  }

  function renderMiEstrategia() {
    const sub = state.ui.strategySubTab || "estrategia";
    if (sub === "diagnostico") {
      return `
        <div style="margin-bottom:-12px">
          <button type="button" class="cta ghost sm" data-strat-subtab="estrategia">← Volver a Mi Estrategia</button>
        </div>
        ${renderDiagnostico()}
      `;
    }
    if (sub === "lineas") {
      return `
        <div style="margin-bottom:-12px">
          <button type="button" class="cta ghost sm" data-strat-subtab="estrategia">← Volver a Mi Estrategia</button>
        </div>
        ${renderLineas()}
      `;
    }
    return renderEstrategia();
  }

  function renderHerramientas() {
    const sub = state.ui.toolsSubTab || "activos";
    if (sub === "historial") return renderHistorial();
    const tabs = [
      { id: "activos", label: "Almacén visual" },
      { id: "seguimiento", label: "Vistas y citas" }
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
    } else if (currentRoute === "activos" || currentRoute === "seguimiento" || currentRoute === "historial") {
      state.ui.toolsSubTab = currentRoute;
    }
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
      const showGoPro = currentRoute !== "planes" && currentRoute !== "admin" && state.subscription !== "Premium";
      const fabHtml = showGoPro ? `<button type="button" class="go-pro-fab" id="btn-go-pro" data-nav="planes">✨ Mejorar plan (Go Pro)</button>` : "";
      app.innerHTML = `<div class="shell">${renderSidebar()}<main class="main">${body}</main></div>${fabHtml}`;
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
      else if (sub === "lineas") bindLineasEvents();
      else bindEstrategiaEvents();
    }
    else if (currentRoute === "calendario") bindCalendarioEvents();
    else if (currentRoute === "generador") bindGeneradorEvents();
    else if (currentRoute === "bio") bindBioEvents();
    else if (currentRoute === "herramientas" || currentRoute === "activos" || currentRoute === "seguimiento" || currentRoute === "historial") {
      const sub = state.ui.toolsSubTab || "activos";
      if (sub === "seguimiento") bindSeguimientoEvents();
      else if (sub === "historial") bindHistorialEvents();
      else bindActivosEvents();
    }
    else if (currentRoute === "planes") bindPlanesEvents();
    else if (currentRoute === "admin") bindAdminEvents();
  }

  function bindBienvenidaEvents() {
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
      state.session.userName = cleanName.split(/\s+/)[0];
      state.session.email = cleanEmail;
      state.session.emailVerified = true;
      state.session.role = verifiedUser ? verifiedUser.role : (isAdminEmail(cleanEmail) ? "admin" : "user");
      state.session.loggedIn = true;
      saveState();
      const loaded = await hydrateAccountFromBackend(cleanEmail);
      showToast(`Sesión iniciada con Google (${cleanEmail})`);
      if (state.session.role === "admin") {
        navigate("admin");
      } else if (isRegisterFlow && !loaded) {
        state.session.onboardingStep = 2;
        state.session.onboardingDone = false;
        saveState();
        navigate("onboarding");
      } else {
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
          width: 320,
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

      state.session.email = serverAuthUser ? serverAuthUser.email : email;
      state.session.role = serverAuthUser ? serverAuthUser.role : (isAdminEmail(email) ? "admin" : "user");
      state.session.password = pass;
      if (serverAuthUser && serverAuthUser.name) {
        state.session.userName = serverAuthUser.name.split(/\s+/)[0];
      } else if (state.session.role === "admin") {
        state.session.userName = "María José";
      } else if (!state.session.userName || state.session.userName === "Camila" || state.session.userName === "María José") {
        const guess = email.split("@")[0].replace(/[._-]+/g, " ");
        state.session.userName = guess.charAt(0).toUpperCase() + guess.slice(1);
      }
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
        showToast(`Bienvenida de nuevo, ${state.session.userName}`);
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

  function startGoogleVerification(name, mail, pass) {
    const cleanName = (name || "").trim() || mail.split("@")[0];
    const code = String(Math.floor(100000 + Math.random() * 900000));
    state.session.pendingVerification = {
      email: mail,
      name: cleanName,
      pass: pass || state.session.password || "12345678",
      code,
      sent: false,
      via: "Enviando..."
    };
    saveState();
    showToast(`Enviando código de verificación a ${mail}...`);
    sendVerificationEmail(mail, cleanName, code).then((res) => {
      if (state.session.pendingVerification) {
        state.session.pendingVerification.sent = res.sent;
        state.session.pendingVerification.via = res.via;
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
    document.getElementById("verify-email-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const entered = document.getElementById("ver-code").value.trim();
      if (!pv) {
        showToast("No hay verificación pendiente");
        return;
      }
      let dbCheckedOk = false;
      if (isPhpBackendHost()) {
        try {
          const res = await fetch("api/verify-code.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: pv.email, code: entered })
          });
          if (res.ok) {
            const v = await res.json();
            if (v && v.dbConnected) {
              if (!v.verified) {
                showToast(v.error || "El código de verificación no coincide");
                return;
              }
              dbCheckedOk = true;
            }
          }
        } catch {}
      }
      if (!dbCheckedOk && entered !== pv.code) {
        showToast("El código de verificación no coincide");
        return;
      }
      state.session.userName = pv.name.split(/\s+/)[0];
      state.session.email = pv.email;
      state.session.password = pv.pass || state.session.password;
      state.session.emailVerified = true;
      state.session.role = isAdminEmail(pv.email) ? "admin" : "user";
      state.session.pendingVerification = null;
      if (state.session.role === "admin") {
        state.session.loggedIn = true;
        saveState();
        hydrateAccountFromBackend(state.session.email);
        showToast(`Correo verificado · Bienvenida administradora`);
        navigate("admin");
      } else {
        state.session.onboardingStep = 2;
        state.session.onboardingDone = false;
        saveState();
        showToast(`Correo ${pv.email} verificado correctamente`);
        navigate("onboarding");
      }
    });

    document.getElementById("btn-resend-ver").addEventListener("click", () => {
      if (!pv) return;
      pv.code = String(Math.floor(100000 + Math.random() * 900000));
      saveState();
      sendVerificationEmail(pv.email, pv.name, pv.code).then((res) => {
        pv.sent = res.sent;
        pv.via = res.via;
        saveState();
        render();
      });
      showToast(`Nuevo código enviado a ${pv.email}`);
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
          const sentRes = await sendVerificationEmail(mail, mail.split("@")[0], code);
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
        <p class="lead">PlanConect ayuda a negocios de belleza en tu ciudad a organizar su estrategia y calendario de contenidos con apoyo de IA.</p>
        <p class="lead" style="margin-top:10px">Los textos e ideas generados pueden editarse libremente y se almacenan localmente en tu navegador y servidor local.</p>
        <div style="margin-top:16px"><button type="button" class="cta sm" id="terms-ok">Entendido</button></div>
      `, () => { document.getElementById("terms-ok").onclick = closeModal; });
    });

    document.getElementById("link-privacy").addEventListener("click", (e) => {
      e.preventDefault();
      openModal("Política de privacidad · PlanConect", `
        <p class="lead">Tus datos de negocio, calendario y métricas se utilizan únicamente para personalizar tu estrategia de contenido dentro de la plataforma.</p>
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
      document.getElementById("ob-need").addEventListener("input", (e) => { state.business.audienceNeed = e.target.value; });
      document.getElementById("ob-peak").addEventListener("input", (e) => { state.business.peakTime = e.target.value; });

      document.getElementById("ob-back").addEventListener("click", () => {
        state.session.onboardingStep = 2;
        saveState();
        render();
      });
      document.getElementById("ob-next").addEventListener("click", () => {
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
      document.getElementById("ob-finish").addEventListener("click", () => {
        applyNicheToWorkspace(false);
        state.session.onboardingDone = true;
        state.session.loggedIn = true;
        saveState();
        showToast(`¡Perfil y generadores adaptados a ${state.business.type}!`);
        navigate("panel");
      });
    }
  }

  function bindPanelEvents() {
    const plan = getActivePlan();
    const posts = plan.posts.slice().sort((a, b) => a.day - b.day);
    const todayOrNext = posts.find((p) => p.isToday && p.status !== "Publicada") || posts.find((p) => p.status !== "Publicada") || posts[0];

    const openTodayInGenerator = () => {
      if (todayOrNext) state.ui.activePostId = todayOrNext.id;
      saveState();
      navigate("generador");
    };

    const panelTodayBtn = document.getElementById("btn-panel-today");
    if (panelTodayBtn) panelTodayBtn.addEventListener("click", openTodayInGenerator);
    const stepTodayBtn = document.getElementById("btn-step-today");
    if (stepTodayBtn) stepTodayBtn.addEventListener("click", openTodayInGenerator);

    const alertsBtn = document.getElementById("btn-panel-alerts");
    if (alertsBtn) {
      alertsBtn.addEventListener("click", () => {
        state.ui.strategySubTab = "estrategia";
        navigate("estrategia");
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
        if (post) {
          state.ui.selectedDay = post.day;
          state.ui.activePostId = post.id;
          saveState();
          navigate("generador");
        }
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

    const saveBusinessForm = (forceAdapt = false) => {
      const prevType = state.business.type;
      state.business.name = document.getElementById("mn-name").value.trim() || "Mi Estudio";
      const checkedType = document.querySelector('input[name="mn-type"]:checked');
      if (checkedType) state.business.type = checkedType.value;
      state.business.description = document.getElementById("mn-desc").value.trim();
      state.business.services = document.getElementById("mn-services").value.trim();
      state.business.location = document.getElementById("mn-location").value.trim() || "Tu ciudad";
      const nets = Array.from(document.querySelectorAll(".mn-net:checked")).map((c) => c.value);
      if (nets.length) state.business.networks = nets;
      const tones = Array.from(document.querySelectorAll(".mn-tone.on")).map((b) => b.getAttribute("data-tone"));
      if (tones.length) state.business.tones = tones;
      state.session.userName = document.getElementById("mn-user").value.trim() || state.session.userName;
      state.session.email = document.getElementById("mn-email").value.trim() || state.session.email;
      state.business.audience = document.getElementById("mn-audience").value.trim();
      state.business.bookingChannel = document.getElementById("mn-channel").value.trim();
      state.business.socialLinks = {
        instagram: document.getElementById("mn-ig")?.value.trim() || "",
        tiktok: document.getElementById("mn-tt")?.value.trim() || "",
        facebook: document.getElementById("mn-fb")?.value.trim() || "",
        whatsapp: document.getElementById("mn-wa")?.value.trim() || ""
      };
      const changedNiche = state.business.type !== prevType;
      if (changedNiche || forceAdapt) {
        applyNicheToWorkspace(true);
        saveState();
        showToast(`Generadores adaptados automáticamente a ${state.business.type}`);
      } else {
        regenerateDiagnosisFromBusiness();
        saveState();
        showToast("Cambios de tu negocio guardados");
      }
      render();
    };

    document.getElementById("btn-save-business").addEventListener("click", () => saveBusinessForm(false));
    const adaptBtn = document.getElementById("btn-adapt-niche");
    if (adaptBtn) adaptBtn.addEventListener("click", () => saveBusinessForm(true));

    document.getElementById("btn-open-wizard").addEventListener("click", () => {
      state.session.onboardingStep = 2;
      saveState();
      navigate("onboarding");
    });

    document.getElementById("btn-mn-logout").addEventListener("click", () => {
      state.session.loggedIn = false;
      saveState();
      navigate("login");
    });

    document.getElementById("btn-reset-demo").addEventListener("click", () => {
      openModal("Restablecer datos de ejemplo", `
        <p class="lead">Se restaurará el perfil de Salón Brisa, el calendario de diciembre 2026 y todas las métricas iniciales.</p>
        <div class="foot" style="margin-top:16px">
          <button type="button" class="cta ghost sm" id="reset-cancel">Cancelar</button>
          <button type="button" class="cta sm" id="reset-confirm">Restablecer</button>
        </div>
      `, () => {
        document.getElementById("reset-cancel").onclick = closeModal;
        document.getElementById("reset-confirm").onclick = () => {
          state = defaultState();
          state.session.loggedIn = true;
          saveState();
          closeModal();
          showToast("Datos demo restablecidos");
          navigate("panel");
        };
      });
    });
  }

  function bindDiagnosticoEvents() {
    document.getElementById("btn-reanalyze").addEventListener("click", () => {
      regenerateDiagnosisFromBusiness();
      saveState();
      showToast("Diagnóstico actualizado según tu perfil de negocio");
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

    document.getElementById("btn-analyze-comp").addEventListener("click", () => {
      const c1 = document.getElementById("comp-1").value.trim();
      const c2 = document.getElementById("comp-2").value.trim();
      const c3 = document.getElementById("comp-3").value.trim();
      const n1 = document.getElementById("comp-note-1")?.value || "Pocas publicaciones educativas";
      const n2 = document.getElementById("comp-note-2")?.value || "Solo promociones";
      const n3 = document.getElementById("comp-note-3")?.value || "No muestran detrás de cámaras";
      state.diagnosis.competitors = [c1, c2, c3];
      state.diagnosis.competitorNotes = [n1, n2, n3];
      const obsPairs = [
        { handle: c1, note: n1 },
        { handle: c2, note: n2 },
        { handle: c3, note: n3 }
      ].filter((x) => x.handle);
      const noteAction = {
        "Pocas publicaciones educativas": "crea tips breves y guías prácticas para posicionarte como referencia",
        "Solo promociones": "alterna ofertas con historias reales, antes/después y consejos útiles",
        "No muestran detrás de cámaras": "muestra tu proceso de trabajo y equipo para generar cercanía y confianza",
        "No responden rápido por WhatsApp": `responde precios y horarios directo por ${state.business.bookingChannel || "WhatsApp"} con llamado claro`,
        "Poca constancia": "mantén 3 publicaciones semanales fijas con ayuda de tu calendario editorial"
      };
      if (obsPairs.length) {
        state.diagnosis.competitorInsights = obsPairs.map(
          (p) => `Frente a ${p.handle} (${p.note.toLowerCase()}): ${noteAction[p.note] || "diferénciate con contenido educativo y cercano"}`
        );
        state.diagnosis.competitorInsights.push(
          `Oportunidad local en ${state.business.location}: destacar atención rápida y reserva por ${state.business.bookingChannel || "WhatsApp"}`
        );
        showToast(`Competencia analizada (${obsPairs.length} cuenta${obsPairs.length > 1 ? "s" : ""})`);
      } else {
        state.diagnosis.competitorInsights = [
          `Basado en tu observación (${n1.toLowerCase()}): ${noteAction[n1]}`,
          `Frente a cuentas que ${n2.toLowerCase()}: ${noteAction[n2]}`
        ];
        showToast("Análisis actualizado con referencias del sector");
      }
      saveState();
      render();
    });
  }

  function bindEstrategiaEvents() {
    document.getElementById("btn-regen-strategy").addEventListener("click", () => {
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

    document.getElementById("btn-strat-gen-cal").addEventListener("click", () => {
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
        const post = plan.posts.find((p) => p.status !== "Publicada") || plan.posts[0];
        if (post) state.ui.activePostId = post.id;
        saveState();
        navigate("generador");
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
        const plan = getActivePlan();
        const usedDays = new Set(plan.posts.map((p) => p.day));
        let targetDay = plan.todayDay || 3;
        while (usedDays.has(targetDay) && targetDay < plan.daysInMonth) targetDay++;
        const newPost = {
          id: `tr_${Date.now()}`,
          day: targetDay,
          weekday: getWeekdayName(plan, targetDay),
          title: tr.title.slice(0, 44),
          format: "Reel",
          network: state.business.networks[0] || "Instagram",
          line: "Tendencias",
          objective: "Atraer nuevas clientas",
          status: "Pendiente",
          metricsRegistered: false,
          metrics: { reach: "", interactions: "", views: "", newFollowers: "" },
          content: {
            idea: `${tr.title} — ${tr.action}`,
            titulo: tr.title,
            copy: `Tendencia aplicada para ${state.business.name}. ${tr.action}`,
            cta: `Agenda tu cita por ${state.business.bookingChannel || "WhatsApp"}.`,
            guion: [
              `Gancho visual fuerte: "${tr.title}"`,
              `Plano detalle: ${tr.action}`,
              `Invitación directa a agendar por WhatsApp o Link-in-Bio`
            ],
            hashtags: localHashtagPack(state.business)
          }
        };
        plan.posts = plan.posts.filter((p) => p.day !== targetDay);
        plan.posts.push(newPost);
        state.ui.selectedDay = targetDay;
        state.ui.activePostId = newPost.id;
        saveState();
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
        state.ui.showFullMonthCal = !state.ui.showFullMonthCal;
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
        if (!post) return;
        state.ui.selectedDay = post.day;
        state.ui.activePostId = post.id;
        saveState();
        navigate("generador");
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

    document.getElementById("btn-cal-regen").addEventListener("click", () => {
      buildCalendarFromLines(plan);
      showToast("Calendario regenerado con tus líneas activas");
      render();
    });

    document.getElementById("btn-cal-export").addEventListener("click", () => {
      openModal(`Exportar · ${plan.name}`, `
        <p class="lead">Descarga tu calendario editorial o compártelo con tu equipo.</p>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">
          <button type="button" class="cta" id="exp-csv">Descargar Excel (.csv)</button>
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
        if (post) {
          state.ui.activePostId = post.id;
          saveState();
          navigate("generador");
        }
      });
    }

    const editPostBtn = document.getElementById("btn-cal-edit-post");
    if (editPostBtn) {
      editPostBtn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.day === state.ui.selectedDay);
        if (!post) return;
        openModal(`Editar día ${post.day}`, `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Título corto en calendario<input type="text" id="cp-title" value="${escapeHtml(post.title)}"></label>
            <label class="f">Formato
              <select id="cp-format">
                ${["Reel", "Carrusel", "Historia", "Foto"].map((f) => `<option value="${f}" ${post.format === f ? "selected" : ""}>${f}</option>`).join("")}
              </select>
            </label>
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
          document.querySelectorAll(".cp-net-opt").forEach((b) => {
            b.onclick = () => {
              chosenNet = b.getAttribute("data-net");
              document.querySelectorAll(".cp-net-opt").forEach((x) => x.classList.toggle("on", x === b));
            };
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
            post.network = chosenNet;
            post.line = document.getElementById("cp-line").value;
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
        openModal(`Programar publicación · ${day} ${plan.shortMonth}`, `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Tema o título<input type="text" id="np-title" placeholder="Ej. Recomendación de tratamiento"></label>
            <label class="f">Formato
              <select id="np-format">
                <option value="Reel">Reel</option>
                <option value="Carrusel">Carrusel</option>
                <option value="Historia">Historia</option>
                <option value="Foto">Foto</option>
              </select>
            </label>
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
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="np-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="np-save">Programar</button>
            </div>
          </div>
        `, () => {
          let chosenNet = "Instagram";
          document.querySelectorAll(".np-net-opt").forEach((b) => {
            b.onclick = () => {
              chosenNet = b.getAttribute("data-net");
              document.querySelectorAll(".np-net-opt").forEach((x) => x.classList.toggle("on", x === b));
            };
          });
          document.getElementById("np-cancel").onclick = closeModal;
          document.getElementById("np-save").onclick = () => {
            const title = document.getElementById("np-title").value.trim() || "Nueva publicación";
            const format = document.getElementById("np-format").value;
            const network = chosenNet;
            const line = document.getElementById("np-line").value;
            const newPost = {
              id: "p_" + Date.now(),
              day,
              weekday: getWeekdayName(plan, day),
              title,
              format,
              network,
              line,
              objective: "Generar confianza",
              status: "Pendiente",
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
            showToast("Publicación programada en el calendario");
            render();
          };
        });
      });
    }
  }

  function generateVariation(post, field) {
    const biz = state.business.name || "Mi Estudio";
    const loc = state.business.location || "Tu ciudad";
    const ch = state.business.bookingChannel || "WhatsApp";
    const np = getNicheProfile(state.business.type);
    const cleanLoc = loc.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "") || "TuCiudad";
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
    const post = plan.posts.find((p) => p.id === state.ui.activePostId) || plan.posts[0];
    if (!post) return;

    const sel = document.getElementById("gen-post-select");
    if (sel) {
      sel.addEventListener("change", () => {
        state.ui.activePostId = sel.value;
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

    const copApplyBtn = document.getElementById("btn-cop-apply");
    if (copApplyBtn) {
      copApplyBtn.addEventListener("click", () => {
        if (state.adminData?.aiControl?.killSwitch) {
          showToast("IA pausada temporalmente por administración (Kill Switch activo)");
          return;
        }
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
        ["idea", "titulo", "copy", "cta", "guion", "hashtags"].forEach((f) => generateVariation(post, f));
        if (topic) {
          post.content.titulo = `${topic} — lo que nadie te cuenta`;
          post.content.idea = `${topic} (${tone.toLowerCase()}) orientado a ${obj.toLowerCase()} en ${net}.`;
        }
        saveState();
        showToast(`Estructura generada para ${net} (${fmt})`);
        render();
      });
    }

    document.getElementById("btn-gen-regen-all").addEventListener("click", () => {
      if (state.adminData?.aiControl?.killSwitch) {
        showToast("IA pausada temporalmente por administración (Kill Switch activo)");
        return;
      }
      ["idea", "titulo", "copy", "cta", "guion", "hashtags"].forEach((f) => generateVariation(post, f));
      const mainAcc = state.adminData?.accounts?.find((a) => a.isMainDemo || a.businessName === state.business.name);
      if (mainAcc) {
        mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + 650;
        mainAcc.scriptsCount = (mainAcc.scriptsCount || 0) + 1;
      }
      if (state.adminData?.aiControl) {
        state.adminData.aiControl.apiSpendMonthUsd = Number(((state.adminData.aiControl.apiSpendMonthUsd || 6.45) + 0.02).toFixed(2));
      }
      saveState();
      showToast("Contenido regenerado por completo");
      render();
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
      btn.addEventListener("click", () => {
        if (state.adminData?.aiControl?.killSwitch) {
          showToast("IA pausada temporalmente por administración (Kill Switch activo)");
          return;
        }
        const field = btn.getAttribute("data-gen-regen");
        generateVariation(post, field);
        const mainAcc = state.adminData?.accounts?.find((a) => a.isMainDemo || a.businessName === state.business.name);
        if (mainAcc) mainAcc.tokensUsed = (mainAcc.tokensUsed || 0) + 180;
        saveState();
        showToast("Nueva versión generada");
        render();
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
              `CTA directo al Link-in-Bio o WhatsApp`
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
        linkClicks: Math.max(bookingsVal * 2, Number(state.funnel?.linkClicks || 64)),
        whatsappBookings: bookingsVal
      };
      state.business.bookingCount = bookingsVal;
      saveState();
      showToast("Vistas y citas actualizadas");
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

    document.querySelectorAll("[data-seg-open-gen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const post = plan.posts.find((p) => p.id === btn.getAttribute("data-seg-open-gen"));
        if (post) {
          state.ui.activePostId = post.id;
          state.ui.selectedDay = post.day;
          saveState();
          navigate("generador");
        }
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
    document.querySelectorAll("[data-choose-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planName = btn.getAttribute("data-choose-plan");
        if (state.subscription === planName) {
          showToast(`Ya tienes activo el plan ${planName}`);
          return;
        }
        const isDowngradeToFree = planName === "Gratis" && state.subscription !== "Gratis";
        openModal(isDowngradeToFree ? "Pasar a plan Gratuito" : `Cambiar al plan ${planName}`, `
          <p class="lead">¿Deseas activar el plan <b>${escapeHtml(displayPlanName(planName))}</b> para <b>${escapeHtml(state.business.name)}</b>?</p>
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
          ` : `<p class="hint" style="margin-top:8px">En esta demo local el cambio se aplica al instante sin cobro real.</p>`}
          <div class="foot" style="margin-top:16px">
            <button type="button" class="cta ghost sm" id="pl-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="pl-confirm">Confirmar plan ${escapeHtml(displayPlanName(planName))}</button>
          </div>
        `, () => {
          document.getElementById("pl-cancel").onclick = closeModal;
          document.getElementById("pl-confirm").onclick = () => {
            const prevPlan = state.subscription;
            state.subscription = planName;
            const mainAcc = state.adminData.accounts.find((a) => a.isMainDemo || a.businessName === state.business.name);
            if (mainAcc) mainAcc.plan = planName;
            const now = new Date();
            const hhmm = now.toTimeString().slice(0, 5);
            state.adminData.planChanges.unshift({
              id: "CHG-" + Math.floor(400 + Math.random() * 599),
              date: `03 dic 2026 · ${hhmm}`,
              businessName: state.business.name,
              fromPlan: prevPlan,
              toPlan: planName,
              actor: "Cliente (Planes y precios)"
            });
            if (isDowngradeToFree) {
              state.adminData.cancellationSurveys = state.adminData.cancellationSurveys || [];
              state.adminData.cancellationSurveys.unshift({
                id: "CAN-" + Math.floor(20 + Math.random() * 80),
                date: "03 dic 2026",
                businessName: state.business.name,
                plan: prevPlan,
                reason: document.getElementById("pl-cancel-reason")?.value || "No especificado",
                detail: document.getElementById("pl-cancel-detail")?.value.trim() || ""
              });
            }
            const price = getPlanPrice(planName);
            if (price > 0) {
              state.adminData.payments.unshift({
                id: "PAY-" + Math.floor(1100 + Math.random() * 899),
                date: "03 dic 2026",
                businessName: state.business.name,
                plan: planName,
                amount: price,
                method: "Deuna / PayPhone",
                status: "Pendiente"
              });
            }
            saveState();
            closeModal();
            showToast(`Plan ${planName} activado correctamente`);
            render();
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

    document.querySelectorAll("[data-adm-pfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ui.adminPayFilter = btn.getAttribute("data-adm-pfilter");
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

    document.querySelectorAll("[data-adm-toggle-pay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = adm.payments.find((p) => p.id === btn.getAttribute("data-adm-toggle-pay"));
        if (pay) {
          pay.status = pay.status === "Pagado" ? "Pendiente" : "Pagado";
          const acc = adm.accounts.find((a) => a.businessName === pay.businessName);
          if (acc && pay.status === "Pagado" && acc.status === "Pendiente de pago") acc.status = "Activo";
          saveState();
          showToast(`Pago ${pay.id} marcado como ${pay.status}`);
          render();
        }
      });
    });

    document.querySelectorAll("[data-adm-dunning]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = adm.payments.find((p) => p.id === btn.getAttribute("data-adm-dunning"));
        if (!pay) return;
        showToast(`Recordatorio de cobro (Dunning) enviado a ${pay.businessName}`);
      });
    });

    document.querySelectorAll("[data-adm-receipt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = adm.payments.find((p) => p.id === btn.getAttribute("data-adm-receipt"));
        if (!pay) return;
        openModal(`Factura ${pay.invoice || pay.id}`, `
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="kv"><span>Código pago</span><span><b>${escapeHtml(pay.id)}</b></span></div>
            <div class="kv"><span>Negocio</span><span><b>${escapeHtml(pay.businessName)}</b></span></div>
            <div class="kv"><span>Fecha</span><span>${escapeHtml(pay.date)}</span></div>
            <div class="kv"><span>Plan</span><span>${escapeHtml(displayPlanName(pay.plan))}</span></div>
            <div class="kv"><span>Monto</span><span><b>$${Number(pay.amount).toFixed(2)} USD</b></span></div>
            <div class="kv"><span>Método</span><span>${escapeHtml(pay.method)}</span></div>
            <div class="kv"><span>Estado</span><span>${escapeHtml(pay.status)}</span></div>
          </div>
          <div class="foot" style="margin-top:16px">
            <button type="button" class="cta ghost sm" id="rec-close">Cerrar</button>
            <button type="button" class="cta sm" id="rec-print">Imprimir / PDF</button>
          </div>
        `, () => {
          document.getElementById("rec-close").onclick = closeModal;
          document.getElementById("rec-print").onclick = () => { closeModal(); window.print(); };
        });
      });
    });

    const killBtn = document.getElementById("btn-adm-kill-switch");
    if (killBtn) {
      killBtn.addEventListener("click", () => {
        adm.aiControl = adm.aiControl || { killSwitch: false, monthlyBudgetUsd: 18, apiSpendMonthUsd: 6.45, weeklyComparison: [] };
        adm.aiControl.killSwitch = !adm.aiControl.killSwitch;
        saveState();
        showToast(adm.aiControl.killSwitch ? "🛑 Kill Switch activado: IA pausada" : "🟢 Motor IA reactivado");
        render();
      });
    }

    document.querySelectorAll("[data-adm-limit-ai]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const acc = adm.accounts.find((a) => a.id === btn.getAttribute("data-adm-limit-ai"));
        if (!acc) return;
        acc.aiLimited = !acc.aiLimited;
        saveState();
        showToast(acc.aiLimited ? `Límite de tokens aplicado a ${acc.businessName}` : `IA reactivada para ${acc.businessName}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-acc-plan]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const acc = adm.accounts.find((a) => a.id === sel.getAttribute("data-adm-acc-plan"));
        if (!acc) return;
        const oldPlan = acc.plan;
        const newPlan = sel.value;
        acc.plan = newPlan;
        if (acc.isMainDemo) state.subscription = newPlan;
        const hhmm = new Date().toTimeString().slice(0, 5);
        adm.planChanges.unshift({
          id: "CHG-" + Math.floor(400 + Math.random() * 599),
          date: `03 dic 2026 · ${hhmm}`,
          businessName: acc.businessName,
          fromPlan: oldPlan,
          toPlan: newPlan,
          actor: "Administradora"
        });
        saveState();
        showToast(`Plan de ${acc.businessName} cambiado a ${displayPlanName(newPlan)}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-acc-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const acc = adm.accounts.find((a) => a.id === sel.getAttribute("data-adm-acc-status"));
        if (!acc) return;
        acc.status = sel.value;
        saveState();
        showToast(`${acc.businessName}: ${acc.status}`);
        render();
      });
    });

    const addCouponBtn = document.getElementById("btn-adm-add-coupon");
    if (addCouponBtn) {
      addCouponBtn.addEventListener("click", () => {
        const code = (document.getElementById("cp-code")?.value || "").trim().toUpperCase();
        const discountPct = Number(document.getElementById("cp-pct")?.value || 20);
        const partner = (document.getElementById("cp-partner")?.value || "").trim() || "Alianza comercial";
        if (!code) return showToast("Ingresa un código de cupón (ej. ACADEMIA20)");
        adm.coupons = adm.coupons || [];
        adm.coupons.unshift({
          id: "cp-" + Date.now(),
          code,
          discountPct: Math.min(90, Math.max(5, discountPct)),
          partner,
          expires: "28 feb 2027",
          uses: 0,
          active: true
        });
        saveState();
        showToast(`Cupón ${code} creado`);
        render();
      });
    }

    document.querySelectorAll("[data-adm-toggle-coupon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cp = (adm.coupons || []).find((c) => c.id === btn.getAttribute("data-adm-toggle-coupon"));
        if (!cp) return;
        cp.active = !cp.active;
        saveState();
        showToast(`Cupón ${cp.code}: ${cp.active ? "Activo" : "Pausado"}`);
        render();
      });
    });

    document.querySelectorAll("[data-adm-del-coupon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-adm-del-coupon");
        adm.coupons = (adm.coupons || []).filter((c) => c.id !== id);
        saveState();
        showToast("Cupón eliminado");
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
        if (!title) return showToast("Escribe el título o gancho de la tendencia");
        adm.seedTrends = adm.seedTrends || [];
        adm.seedTrends.unshift({ id: "tr-" + Date.now(), niche, tag, title, action, active: true });
        saveState();
        showToast("Tendencia publicada para las usuarias");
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
        showToast("Tendencia eliminada");
        render();
      });
    });

    document.querySelectorAll("[data-adm-ticket-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const tk = (adm.supportTickets || []).find((t) => t.id === sel.getAttribute("data-adm-ticket-status"));
        if (!tk) return;
        tk.status = sel.value;
        saveState();
        showToast(`Ticket ${tk.id} actualizado a ${tk.status}`);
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
        saveState();
        showToast(`Respuesta enviada a ${tk.owner}`);
        render();
      });
    });

    const openRegisterPaymentModal = (presetBiz) => {
      openModal("Registrar nuevo pago", `
        <div style="display:flex;flex-direction:column;gap:12px">
          <label class="f">Negocio
            <select id="np-biz">
              ${adm.accounts.map((a) => `<option value="${escapeHtml(a.businessName)}" ${presetBiz === a.businessName ? "selected" : ""}>${escapeHtml(a.businessName)} (${escapeHtml(displayPlanName(a.plan))})</option>`).join("")}
            </select>
          </label>
          <label class="f">Plan
            <select id="np-plan">
              ${["Básico", "Pro", "Premium"].map((pl) => `<option value="${pl}">${escapeHtml(displayPlanName(pl))} ($${getPlanPrice(pl)})</option>`).join("")}
            </select>
          </label>
          <label class="f">Método de pago
            <select id="np-method">
              ${adm.paymentMethods.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("")}
            </select>
          </label>
          <label class="f">Estado
            <select id="np-status">
              <option value="Pagado">Pagado</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Rechazado">Rechazado</option>
            </select>
          </label>
          <div class="foot" style="margin-top:8px">
            <button type="button" class="cta ghost sm" id="npay-cancel">Cancelar</button>
            <button type="button" class="cta sm" id="npay-save">Guardar pago</button>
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
          adm.payments.unshift({
            id: "PAY-" + num,
            invoice: "FAC-2026-" + String(num).slice(-3),
            date: "03 dic 2026",
            businessName,
            plan,
            amount: getPlanPrice(plan),
            method,
            status
          });
          const acc = adm.accounts.find((a) => a.businessName === businessName);
          if (acc && status === "Pagado") acc.status = "Activo";
          saveState();
          closeModal();
          showToast(`Pago registrado para ${businessName}`);
          render();
        };
      });
    };

    document.getElementById("btn-adm-new-pay").addEventListener("click", () => openRegisterPaymentModal());
    document.querySelectorAll("[data-adm-charge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const acc = adm.accounts.find((a) => a.id === btn.getAttribute("data-adm-charge"));
        openRegisterPaymentModal(acc ? acc.businessName : undefined);
      });
    });

    const addBizBtn = document.getElementById("btn-adm-add-biz");
    if (addBizBtn) {
      addBizBtn.addEventListener("click", () => {
        openModal("Agregar suscriptor", `
          <div style="display:flex;flex-direction:column;gap:12px">
            <label class="f">Nombre del negocio<input type="text" id="ab-name" placeholder="Ej. Glamour Spa"></label>
            <label class="f">Responsable<input type="text" id="ab-owner" placeholder="Ej. Andrea León"></label>
            <label class="f">Correo<input type="email" id="ab-email" placeholder="andrea@glamour.ec"></label>
            <label class="f">Nicho de belleza
              <select id="ab-niche">
                <option value="Salón de belleza">Salón de belleza</option>
                <option value="Uñas y estética">Uñas y estética</option>
                <option value="Pestañas">Pestañas</option>
                <option value="Skincare">Skincare</option>
                <option value="Barbería">Barbería</option>
              </select>
            </label>
            <label class="f">Plan inicial
              <select id="ab-plan">
                <option value="Gratis">Gratis</option>
                <option value="Básico">Básico ($5)</option>
                <option value="Pro" selected>Emprendedor ($10)</option>
                <option value="Premium">Premium ($20)</option>
              </select>
            </label>
            <div class="foot" style="margin-top:8px">
              <button type="button" class="cta ghost sm" id="ab-cancel">Cancelar</button>
              <button type="button" class="cta sm" id="ab-save">Registrar negocio</button>
            </div>
          </div>
        `, () => {
          document.getElementById("ab-cancel").onclick = closeModal;
          document.getElementById("ab-save").onclick = () => {
            const businessName = document.getElementById("ab-name").value.trim();
            if (!businessName) return showToast("Ingresa el nombre del negocio");
            const owner = document.getElementById("ab-owner").value.trim() || "Propietaria";
            const email = document.getElementById("ab-email").value.trim() || "contacto@negocio.ec";
            const type = document.getElementById("ab-niche").value || "Belleza";
            const plan = document.getElementById("ab-plan").value;
            adm.accounts.unshift({
              id: "acc-" + Date.now(),
              businessName,
              owner,
              email,
              type,
              plan,
              status: "Activo",
              renewalDate: "03 ene 2027",
              tokensUsed: 1200,
              scriptsCount: 2,
              aiLimited: false
            });
            saveState();
            closeModal();
            showToast(`Suscriptor "${businessName}" agregado`);
            render();
          };
        });
      });
    }

    const savePricesBtn = document.getElementById("btn-adm-save-prices");
    if (savePricesBtn) {
      savePricesBtn.addEventListener("click", () => {
        adm.planPrices.Gratis = Number(document.getElementById("adm-p-gratis").value || 0);
        adm.planPrices["Básico"] = Number(document.getElementById("adm-p-basico").value || 5);
        adm.planPrices.Pro = Number(document.getElementById("adm-p-pro").value || 10);
        adm.planPrices.Premium = Number(document.getElementById("adm-p-premium").value || 20);
        saveState();
        showToast("Tarifas actualizadas");
        render();
      });
    }
    const saveIntBtn = document.getElementById("btn-adm-save-int");
    if (saveIntBtn) {
      saveIntBtn.addEventListener("click", () => {
        adm.integrations = {
          googleClientId: document.getElementById("adm-int-gclient")?.value.trim() || "",
          fromEmail: document.getElementById("adm-int-from")?.value.trim() || "no-reply@planconect.com",
          emailjsServiceId: document.getElementById("adm-int-ejs-svc")?.value.trim() || "",
          emailjsTemplateId: document.getElementById("adm-int-ejs-tpl")?.value.trim() || "",
          emailjsPublicKey: document.getElementById("adm-int-ejs-pub")?.value.trim() || ""
        };
        saveState();
        showToast("Integraciones guardadas");
        render();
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
        saveState();
        const ok = await hydrateAccountFromBackend(state.session.email);
        showToast(ok ? "Sincronizado con MySQL" : "Guardado local (BD aún no conectada aquí)");
      });
    }

    document.querySelectorAll(".adm-pm-chk").forEach((chk) => {
      chk.addEventListener("change", () => {
        adm.paymentMethods = Array.from(document.querySelectorAll(".adm-pm-chk:checked")).map((c) => c.value);
        chk.closest(".opt").classList.toggle("on", chk.checked);
        saveState();
      });
    });

    document.getElementById("btn-adm-export").addEventListener("click", () => {
      const header = ["Factura", "Código", "Fecha", "Negocio", "Plan", "Monto USD", "Método", "Estado"];
      const rows = adm.payments.map((p) => [p.invoice || p.id, p.id, p.date, p.businessName, p.plan, p.amount, p.method, p.status]);
      const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "reporte_financiero_planconect.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Reporte financiero (.csv) descargado");
    });
  }

  // Close account popover when clicking outside
  document.addEventListener("click", (e) => {
    if (state.ui.accountMenuOpen && !e.target.closest(".biz-account-wrap")) {
      state.ui.accountMenuOpen = false;
      render();
    }
  });

  // Boot
  render();
  hydrateFromServerIfEmpty();
})();
