/* ============================================
   admin.js - Lógica del panel de administración
   CRUD completo de deseos con import/export
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Inicializar pestañas
  setupTabs();

  // Cargar lista en admin
  refreshAdminList();

  // Configurar formulario de agregar
  setupAddForm();

  // Configurar formulario de editar
  setupEditForm();

  // Configurar import/export
  setupImportExport();
});

/* ---------- Navegación por pestañas ---------- */

/**
 * Configura la navegación entre pestañas del admin
 */
function setupTabs() {
  const buttons = document.querySelectorAll('.sidebar__btn');
  const tabs = document.querySelectorAll('.admin-tab');

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;

      // Actualizar botones activos
      buttons.forEach(b => b.classList.remove('sidebar__btn--active'));
      btn.classList.add('sidebar__btn--active');

      // Mostrar pestaña correspondiente
      tabs.forEach(tab => {
        tab.classList.remove('active');
        if (tab.id === `tab-${tabId}`) {
          tab.classList.add('active');
        }
      });
    });
  });
}

/* ---------- Lista de deseos en admin ---------- */

/**
 * Refresca la lista de deseos mostrada en el panel admin
 */
function refreshAdminList() {
  const wishes = Storage.load();
  const list = document.getElementById('admin-list');
  const empty = document.getElementById('admin-empty');
  const count = document.getElementById('wish-count');

  count.textContent = wishes.length;

  if (wishes.length === 0) {
    list.classList.add('hidden');
    empty.classList.remove('hidden');
    return;
  }

  list.classList.remove('hidden');
  empty.classList.add('hidden');

  list.innerHTML = wishes.map(wish => createAdminItem(wish)).join('');

  // Event listeners para editar y eliminar
  list.querySelectorAll('.admin-item__edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(btn.dataset.id);
    });
  });

  list.querySelectorAll('.admin-item__delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('¿Estás seguro de que quieres eliminar este deseo?')) {
        Storage.remove(btn.dataset.id);
        refreshAdminList();
        Utils.showToast('Deseo eliminado', 'success');
      }
    });
  });
}

/**
 * Crea el HTML de un item de la lista admin
 * @param {Object} wish - Deseo a renderizar
 * @returns {string} HTML del item
 */
function createAdminItem(wish) {
  const domain = Utils.extractDomain(wish.url);
  const priorityLabel = { high: 'Alta', medium: 'Media', low: 'Baja' };
  const priorityClass = `wish-card__priority--${wish.priority}`;

  const hasImage = wish.image && wish.image.trim() !== '';
  const imageContent = hasImage
    ? `<img class="admin-item__image" src="${escapeAttr(wish.image)}" alt="" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
       <div class="admin-item__fallback" style="display:none;">🎁</div>`
    : `<div class="admin-item__fallback">🎁</div>`;

  return `
    <div class="admin-item" data-id="${wish.id}">
      ${imageContent}
      <div class="admin-item__info">
        <div class="admin-item__title">${escapeHtml(wish.title)}</div>
        <div class="admin-item__url">${escapeHtml(domain)}</div>
      </div>
      <span class="admin-item__priority ${priorityClass}">
        ${priorityLabel[wish.priority] || 'Media'}
      </span>
      <div class="admin-item__actions">
        <button class="btn btn--secondary btn--small admin-item__edit" data-id="${wish.id}">✏️</button>
        <button class="btn btn--danger btn--small admin-item__delete" data-id="${wish.id}">🗑️</button>
      </div>
    </div>
  `;
}

/**
 * Escapa atributos HTML
 * @param {string} str - Texto a escapar
 * @returns {string} Texto seguro
 */
function escapeAttr(str) {
  if (!str) return '';
  return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Escapa HTML
 * @param {string} str - Texto a escapar
 * @returns {string} Texto seguro
 */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ---------- Formulario: Agregar deseos ---------- */

/**
 * Configura el formulario de agregar nuevo deseo
 */
function setupAddForm() {
  const form = document.getElementById('wish-form');
  const fetchBtn = document.getElementById('fetch-btn');
  const urlInput = document.getElementById('wish-url');
  const previewSection = document.getElementById('preview-section');

  // Botón "Obtener info del link"
  fetchBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
      Utils.showToast('Ingresa una URL primero', 'error');
      return;
    }

    // Validar URL
    try {
      new URL(url);
    } catch {
      Utils.showToast('URL no válida', 'error');
      return;
    }

    fetchBtn.disabled = true;
    fetchBtn.textContent = '⏳ Buscando...';

    try {
      const metadata = await Utils.fetchUrlMetadata(url);

      // Llenar campos con la info obtenida
      if (metadata.title) {
        document.getElementById('wish-title').value = Utils.cleanText(metadata.title, 150);
      }
      if (metadata.image) {
        document.getElementById('wish-image').value = metadata.image;
        document.getElementById('preview-image').src = metadata.image;
        document.getElementById('preview-image').style.display = 'block';
      } else {
        document.getElementById('preview-image').style.display = 'none';
      }
      if (metadata.description) {
        document.getElementById('wish-description').value = Utils.cleanText(metadata.description, 300);
      }

      // Vista previa
      document.getElementById('preview-site').textContent = metadata.siteName || '';
      document.getElementById('preview-site').style.display = metadata.siteName ? 'block' : 'none';
      document.getElementById('preview-title').textContent = metadata.title || Utils.extractDomain(url);
      document.getElementById('preview-description').textContent = metadata.description || '';
      document.getElementById('preview-description').style.display = metadata.description ? 'block' : 'none';
      document.getElementById('preview-url').textContent = url;

      previewSection.classList.remove('hidden');

      const parts = [metadata.title && 'título', metadata.image && 'imagen', metadata.description && 'descripción'].filter(Boolean);
      Utils.showToast(`Obtenido: ${parts.join(', ') || 'info básica'}`, 'success');
    } catch (err) {
      console.error('Error fetching metadata:', err);
      Utils.showToast('No se pudo obtener la info. Complétala manualmente.', 'error');
    } finally {
      fetchBtn.disabled = false;
      fetchBtn.textContent = '🔍 Obtener info del link';
    }
  });

  // Submit del formulario
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const wish = {
      title: document.getElementById('wish-title').value.trim(),
      url: document.getElementById('wish-url').value.trim(),
      image: document.getElementById('wish-image').value.trim(),
      description: document.getElementById('wish-description').value.trim(),
      priority: document.getElementById('wish-priority').value,
    };

    if (!wish.title) {
      Utils.showToast('El nombre es obligatorio', 'error');
      return;
    }

    Storage.add(wish);
    form.reset();
    previewSection.classList.add('hidden');
    refreshAdminList();
    Utils.showToast('¡Deseo agregado!', 'success');

    // Cambiar a la pestaña de lista
    document.querySelector('[data-tab="list"]').click();
  });
}

/* ---------- Formulario: Editar deseos ---------- */

/**
 * Configura el formulario de edición de deseos
 */
function setupEditForm() {
  const modal = document.getElementById('edit-modal');
  const overlay = modal.querySelector('.modal__overlay');
  const closeBtn = document.getElementById('edit-modal-close');
  const form = document.getElementById('edit-form');

  // Cerrar modal
  overlay.addEventListener('click', closeEditModal);
  closeBtn.addEventListener('click', closeEditModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeEditModal();
    }
  });

  // Guardar cambios
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const id = document.getElementById('edit-id').value;
    const updates = {
      title: document.getElementById('edit-title').value.trim(),
      url: document.getElementById('edit-url').value.trim(),
      image: document.getElementById('edit-image').value.trim(),
      description: document.getElementById('edit-description').value.trim(),
      priority: document.getElementById('edit-priority').value,
    };

    if (!updates.title) {
      Utils.showToast('El nombre es obligatorio', 'error');
      return;
    }

    Storage.update(id, updates);
    closeEditModal();
    refreshAdminList();
    Utils.showToast('Deseo actualizado', 'success');
  });
}

/**
 * Abre el modal de edición con los datos de un deseo
 * @param {string} id - ID del deseo a editar
 */
function openEditModal(id) {
  const wishes = Storage.load();
  const wish = wishes.find(w => w.id === id);
  if (!wish) return;

  document.getElementById('edit-id').value = wish.id;
  document.getElementById('edit-title').value = wish.title || '';
  document.getElementById('edit-url').value = wish.url || '';
  document.getElementById('edit-image').value = wish.image || '';
  document.getElementById('edit-description').value = wish.description || '';
  document.getElementById('edit-priority').value = wish.priority || 'medium';

  document.getElementById('edit-modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

/**
 * Cierra el modal de edición
 */
function closeEditModal() {
  document.getElementById('edit-modal').classList.add('hidden');
  document.body.style.overflow = '';
}

/* ---------- Importar / Exportar ---------- */

/**
 * Configura los botones de importar y exportar
 */
function setupImportExport() {
  const exportBtn = document.getElementById('export-btn');
  const importBtn = document.getElementById('import-btn');
  const importFile = document.getElementById('import-file');
  const importStatus = document.getElementById('import-status');
  const clearBtn = document.getElementById('clear-btn');

  let pendingFile = null;

  // Exportar
  exportBtn.addEventListener('click', () => {
    Storage.downloadJson();
    Utils.showToast('Archivo descargado', 'success');
  });

  // Seleccionar archivo
  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      pendingFile = file;
      importBtn.disabled = false;
      importStatus.classList.add('hidden');
    }
  });

  // Importar
  importBtn.addEventListener('click', () => {
    if (!pendingFile) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = Storage.importJson(e.target.result);

      importStatus.classList.remove('hidden', 'import-status--success', 'import-status--error');

      if (result.success) {
        importStatus.classList.add('import-status--success');
        importStatus.textContent = `✅ Se importaron ${result.count} deseos correctamente.`;
        refreshAdminList();
        Utils.showToast(`${result.count} deseos importados`, 'success');
      } else {
        importStatus.classList.add('import-status--error');
        importStatus.textContent = `❌ ${result.error}`;
        Utils.showToast('Error al importar', 'error');
      }

      // Resetear
      importFile.value = '';
      pendingFile = null;
      importBtn.disabled = true;
    };

    reader.readAsText(pendingFile);
  });

  // Borrar todo
  clearBtn.addEventListener('click', () => {
    if (confirm('⚠️ ¿Estás SEGURO de que quieres borrar TODOS los deseos? Esta acción no se puede deshacer.')) {
      Storage.clear();
      refreshAdminList();
      Utils.showToast('Todos los deseos han sido eliminados', 'success');
    }
  });
}
