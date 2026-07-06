/* ============================================
   app.js - Lógica de la página pública
   Renderiza la lista de deseos en modo solo lectura
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Cargar deseos y renderizar
  const wishes = Storage.load();
  renderWishes(wishes);

  // Configurar modal de detalle
  setupDetailModal();
});

/**
 * Renderiza la lista de deseos en el grid
 * @param {Array} wishes - Array de deseos a renderizar
 */
function renderWishes(wishes) {
  const grid = document.getElementById('wishes-grid');
  const emptyState = document.getElementById('empty-state');

  if (!wishes || wishes.length === 0) {
    grid.classList.add('hidden');
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  grid.classList.remove('hidden');

  // Ordenar: prioridad alta primero, luego media, luego baja
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const sorted = [...wishes].sort(
    (a, b) => (priorityOrder[a.priority] || 1) - (priorityOrder[b.priority] || 1)
  );

  grid.innerHTML = sorted.map(wish => createWishCard(wish)).join('');

  // Agregar event listeners a las tarjetas
  grid.querySelectorAll('.wish-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.id;
      const wish = sorted.find(w => w.id === id);
      if (wish) openDetailModal(wish);
    });
  });
}

/**
 * Crea el HTML de una tarjeta de deseo
 * @param {Object} wish - Objeto con los datos del deseo
 * @returns {string} HTML de la tarjeta
 */
function createWishCard(wish) {
  const domain = Utils.extractDomain(wish.url);
  const emoji = Utils.getCategoryEmoji(wish.url || '');
  const priorityLabel = { high: 'Alta', medium: 'Media', low: 'Baja' };

  // Determinar si usar imagen o fallback
  const hasImage = wish.image && wish.image.trim() !== '';
  const imageContent = hasImage
    ? `<img
         class="wish-card__image"
         src="${escapeHtml(wish.image)}"
         alt="${escapeHtml(wish.title)}"
         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
         loading="lazy"
       >
       <div class="wish-card__fallback" style="display:none;">${emoji}</div>`
    : `<div class="wish-card__fallback">${emoji}</div>`;

  return `
    <article class="wish-card" data-id="${wish.id}">
      <span class="wish-card__priority wish-card__priority--${wish.priority}">
        ${priorityLabel[wish.priority] || 'Media'}
      </span>
      <div class="wish-card__image-wrapper">
        ${imageContent}
      </div>
      <div class="wish-card__body">
        <h3 class="wish-card__title">${escapeHtml(wish.title)}</h3>
        <p class="wish-card__url">${escapeHtml(domain)}</p>
      </div>
    </article>
  `;
}

/**
 * Escapa HTML para prevenir XSS
 * @param {string} str - Texto a escapar
 * @returns {string} Texto seguro para HTML
 */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ---------- Modal de detalle ---------- */

/**
 * Configura el modal de detalle del deseo
 */
function setupDetailModal() {
  const modal = document.getElementById('detail-modal');
  const overlay = modal.querySelector('.modal__overlay');
  const closeBtn = document.getElementById('modal-close');

  // Cerrar al hacer clic en overlay o botón
  overlay.addEventListener('click', closeDetailModal);
  closeBtn.addEventListener('click', closeDetailModal);

  // Cerrar con tecla Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeDetailModal();
    }
  });
}

/**
 * Abre el modal con los detalles de un deseo
 * @param {Object} wish - Deseo a mostrar
 */
function openDetailModal(wish) {
  const modal = document.getElementById('detail-modal');
  const image = document.getElementById('modal-image');
  const title = document.getElementById('modal-title');
  const description = document.getElementById('modal-description');
  const link = document.getElementById('modal-link');

  const emoji = Utils.getCategoryEmoji(wish.url || '');

  if (wish.image && wish.image.trim()) {
    image.src = wish.image;
    image.alt = wish.title;
    image.style.display = 'block';
    image.onerror = () => {
      image.style.display = 'none';
    };
  } else {
    image.style.display = 'none';
  }

  title.textContent = wish.title;
  description.textContent = wish.description || '';
  description.style.display = wish.description ? 'block' : 'none';

  if (wish.url) {
    link.href = wish.url;
    link.style.display = 'inline-flex';
  } else {
    link.style.display = 'none';
  }

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

/**
 * Cierra el modal de detalle
 */
function closeDetailModal() {
  const modal = document.getElementById('detail-modal');
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}
