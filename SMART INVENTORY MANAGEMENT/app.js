/**
 * Smart Inventory Management System - App Controller
 */

// Initialize our Linked List
let inventory = new InventoryLinkedList();

// State management
let activeTab = 'dashboard';
let currentEditingId = null;
let activeSearchId = null;

// Animation Visualizer State
let animationSteps = [];
let currentStepIndex = -1;
let animationTimer = null;
let isAnimationPlaying = false;
let animationSpeed = 1000; // default 1 second per step
let pendingInsertedId = null; // Track node currently being animated for insertion
let pendingDeletedId = null;  // Track node currently being animated for deletion

// DOM Elements
const navButtons = document.querySelectorAll('.nav-btn');
const panels = document.querySelectorAll('.panel');
const pageTitle = document.getElementById('page-title');
const currentDateEl = document.getElementById('current-date');
const btnQuickAdd = document.getElementById('btn-quick-add');

// Modal Elements
const productModal = document.getElementById('product-modal');
const productForm = document.getElementById('product-form');
const modalTitle = document.getElementById('modal-title');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelModal = document.getElementById('btn-cancel-modal');
const btnSaveModal = document.getElementById('btn-save-modal');
const formEditId = document.getElementById('form-edit-id');
const formProductId = document.getElementById('form-product-id');
const formCategory = document.getElementById('form-category');
const formName = document.getElementById('form-name');
const formPrice = document.getElementById('form-price');
const formQuantity = document.getElementById('form-quantity');
const formReorder = document.getElementById('form-reorder');
const categoriesDatalist = document.getElementById('categories-list');
const idFieldHint = document.getElementById('id-field-hint');

// Dashboard Elements
const metricTotalProducts = document.getElementById('metric-total-products');
const metricTotalValue = document.getElementById('metric-total-value');
const metricLowStock = document.getElementById('metric-low-stock');
const metricTotalCategories = document.getElementById('metric-total-categories');
const lowStockList = document.getElementById('low-stock-list');
const categoryDistribution = document.getElementById('category-distribution');

// Table Elements
const inventoryTableBody = document.getElementById('inventory-table-body');
const tableEmptyState = document.getElementById('table-empty-state');
const inventorySearchInput = document.getElementById('inventory-search');
const inventorySortSelect = document.getElementById('inventory-sort');
const inventoryFilterCategory = document.getElementById('inventory-filter-category');

// Visualizer Elements
const visualizerNodesContainer = document.getElementById('visualizer-nodes-container');
const consoleBody = document.getElementById('console-body');
const btnClearConsole = document.getElementById('btn-clear-console');
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
const btnVisPlay = document.getElementById('btn-vis-play');
const btnVisPause = document.getElementById('btn-vis-pause');
const btnVisStep = document.getElementById('btn-vis-step');
const btnVisReset = document.getElementById('btn-vis-reset');
const visualizerStatus = document.getElementById('visualizer-status');

// Help/Db Elements
const btnLoadMock = document.getElementById('btn-load-mock');
const btnClearDb = document.getElementById('btn-clear-db');

/* ==========================================================================
   INITIALIZATION & PERSISTENCE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Set Date
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  currentDateEl.textContent = new Date().toLocaleDateString('en-US', options);

  // Nav setup
  setupNavigation();

  // Modal setup
  setupModals();

  // Load from local storage
  loadFromLocalStorage();

  // Initial updates
  updateUI();

  // Setup visualizer controls
  setupVisualizerControls();

  // Setup search, sort, and categories select
  setupTableControls();
  
  // Setup database actions
  setupDbActions();

  // Initialize Lucide Icons
  lucide.createIcons();
});

// Load from Local Storage
function loadFromLocalStorage() {
  const data = localStorage.getItem('smart_inventory_data');
  if (data) {
    try {
      const parsed = JSON.parse(data);
      inventory.clear();
      // Re-insert nodes. Since the saved array is already in some order,
      // we just insert them based on the current sort criteria, or by ID to rebuild.
      parsed.forEach(item => {
        const node = new InventoryNode(item.id, item.name, item.category, item.quantity, item.price, item.reorderLevel);
        inventory.insertSorted(node, 'id'); // insert by ID first
      });
    } catch (e) {
      console.error('Error loading inventory from local storage:', e);
    }
  } else {
    // Load default mock data on first load to look premium
    loadMockData(false);
  }
}

// Save to Local Storage
function saveToLocalStorage() {
  const arr = inventory.toArray();
  // Strip next links to prevent circular references in JSON
  const serialized = arr.map(node => ({
    id: node.id,
    name: node.name,
    category: node.category,
    quantity: node.quantity,
    price: node.price,
    reorderLevel: node.reorderLevel
  }));
  localStorage.setItem('smart_inventory_data', JSON.stringify(serialized));
}

// Global update trigger for dashboard and inventory views
function updateUI() {
  renderDashboard();
  renderTable();
  populateCategoryFilters();
}

/* ==========================================================================
   NAVIGATION
   ========================================================================== */

function setupNavigation() {
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.target;
      switchTab(target);
    });
  });
}

function switchTab(tabId) {
  // Stop animation if we switch tabs away from visualizer
  if (tabId !== 'visualizer' && isAnimationPlaying) {
    pauseAnimation();
  }

  // Update nav buttons
  navButtons.forEach(b => {
    if (b.dataset.target === tabId) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });

  // Update panels
  panels.forEach(p => {
    if (p.id === `panel-${tabId}`) {
      p.classList.add('active');
    } else {
      p.classList.remove('active');
    }
  });

  activeTab = tabId;
  pageTitle.textContent = tabId.charAt(0).toUpperCase() + tabId.slice(1);
  if (pageTitle.textContent === 'Help') pageTitle.textContent = 'Data Structure Info';
  if (pageTitle.textContent === 'Inventory') pageTitle.textContent = 'Inventory List';

  // If entering visualizer, make sure it is rendered in idle state
  if (tabId === 'visualizer') {
    if (!isAnimationPlaying && animationSteps.length === 0) {
      renderVisualizer();
    }
  }
}

/* ==========================================================================
   DASHBOARD VIEW RENDERER
   ========================================================================== */

function renderDashboard() {
  const arr = inventory.toArray();
  
  // 1. Metric Cards
  metricTotalProducts.textContent = arr.length;
  
  const totalVal = arr.reduce((acc, curr) => acc + (curr.price * curr.quantity), 0);
  metricTotalValue.textContent = `$${totalVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const lowStockArr = arr.filter(node => node.quantity <= node.reorderLevel);
  metricLowStock.textContent = lowStockArr.length;

  const categories = new Set(arr.map(node => node.category));
  metricTotalCategories.textContent = categories.size;

  // 2. Low Stock Alerts
  lowStockList.innerHTML = '';
  if (lowStockArr.length === 0) {
    lowStockList.innerHTML = `
      <div class="empty-state">
        <i data-lucide="check-circle-2" style="color: var(--success)"></i>
        <p>All items are sufficiently stocked!</p>
      </div>
    `;
  } else {
    lowStockArr.forEach(node => {
      const alertItem = document.createElement('div');
      alertItem.className = 'dashboard-alert-item';
      alertItem.innerHTML = `
        <div class="dashboard-alert-details">
          <h4>${node.name}</h4>
          <p>ID: ${node.id} | Category: ${node.category}</p>
        </div>
        <div class="dashboard-alert-badge">
          Qty: ${node.quantity} / ${node.reorderLevel}
        </div>
      `;
      lowStockList.appendChild(alertItem);
    });
  }

  // 3. Category Distribution Charts
  categoryDistribution.innerHTML = '';
  if (arr.length === 0) {
    categoryDistribution.innerHTML = `
      <div class="empty-state">
        <i data-lucide="tag"></i>
        <p>No inventory products available.</p>
      </div>
    `;
  } else {
    // Count per category
    const catCounts = {};
    arr.forEach(node => {
      catCounts[node.category] = (catCounts[node.category] || 0) + 1;
    });

    // Sort categories by count
    const sortedCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
    
    sortedCats.forEach(([catName, count]) => {
      const percentage = Math.round((count / arr.length) * 100);
      const barWrapper = document.createElement('div');
      barWrapper.className = 'category-bar-wrapper';
      barWrapper.innerHTML = `
        <div class="category-bar-info">
          <span class="category-bar-label">${catName}</span>
          <span class="category-bar-value">${count} item${count > 1 ? 's' : ''} (${percentage}%)</span>
        </div>
        <div class="category-bar-outer">
          <div class="category-bar-inner" style="width: ${percentage}%"></div>
        </div>
      `;
      categoryDistribution.appendChild(barWrapper);
    });
  }

  // Re-trigger icon rendering
  lucide.createIcons();
}

/* ==========================================================================
   INVENTORY TABLE VIEW RENDERER
   ========================================================================== */

function setupTableControls() {
  inventorySearchInput.addEventListener('input', renderTable);
  inventorySortSelect.addEventListener('change', () => {
    // Sorting requires rearranging the linked list.
    // We can do this by rebuilding the list based on the new sorting key!
    rebuildLinkedListSorted(inventorySortSelect.value);
    updateUI();
  });
  inventoryFilterCategory.addEventListener('change', renderTable);
}

function rebuildLinkedListSorted(sortBy) {
  const arr = inventory.toArray();
  inventory.clear();
  arr.forEach(item => {
    // Create new node
    const node = new InventoryNode(item.id, item.name, item.category, item.quantity, item.price, item.reorderLevel);
    inventory.insertSorted(node, sortBy);
  });
  saveToLocalStorage();
}

function populateCategoryFilters() {
  const currentFilter = inventoryFilterCategory.value;
  const arr = inventory.toArray();
  const categories = [...new Set(arr.map(node => node.category))].sort();

  inventoryFilterCategory.innerHTML = '<option value="all">All Categories</option>';
  
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    inventoryFilterCategory.appendChild(opt);
  });

  // Preserve filter selection if it still exists
  if (categories.includes(currentFilter)) {
    inventoryFilterCategory.value = currentFilter;
  } else {
    inventoryFilterCategory.value = 'all';
  }
}

function renderTable() {
  const searchQuery = inventorySearchInput.value.toLowerCase().trim();
  const categoryFilter = inventoryFilterCategory.value;
  
  const arr = inventory.toArray();
  inventoryTableBody.innerHTML = '';

  // Filter the list items in memory (does not change LinkedList itself, just the table display)
  const filtered = arr.filter(node => {
    const matchesSearch = node.name.toLowerCase().includes(searchQuery) || node.id.toLowerCase().includes(searchQuery);
    const matchesCategory = categoryFilter === 'all' || node.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  if (filtered.length === 0) {
    tableEmptyState.classList.remove('hidden');
    document.querySelector('.inventory-table').style.display = 'none';
  } else {
    tableEmptyState.classList.add('hidden');
    document.querySelector('.inventory-table').style.display = 'table';

    filtered.forEach(node => {
      const isLowStock = node.quantity <= node.reorderLevel;
      const statusClass = isLowStock ? 'status-lowstock' : 'status-instock';
      const statusText = isLowStock ? 'Low Stock' : 'In Stock';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-family: var(--font-mono); font-weight: 500;">${node.id}</td>
        <td>
          <div class="product-cell-name">${node.name}</div>
          <div class="product-cell-id">Reference Node ID: #${node.id}</div>
        </td>
        <td><span class="badge-category">${node.category}</span></td>
        <td style="font-weight: 600;">$${node.price.toFixed(2)}</td>
        <td style="font-weight: 500;">${node.quantity}</td>
        <td style="color: var(--text-muted);">${node.reorderLevel}</td>
        <td><span class="stock-status-badge ${statusClass}">${statusText}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn-table-action btn-action-vis" onclick="triggerVisualizerSearch('${node.id}')" title="Trace Node in LinkedList">
              <i data-lucide="git-commit"></i>
            </button>
            <button class="btn-table-action btn-action-edit" onclick="openEditModal('${node.id}')" title="Edit Inventory Node">
              <i data-lucide="edit-3"></i>
            </button>
            <button class="btn-table-action btn-action-delete" onclick="triggerVisualizerDelete('${node.id}')" title="Delete Node">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </td>
      `;
      inventoryTableBody.appendChild(tr);
    });
  }
  lucide.createIcons();
}

/* ==========================================================================
   MODAL DIALOG MANAGEMENT (CRUD FORMS)
   ========================================================================== */

function setupModals() {
  btnQuickAdd.addEventListener('click', () => openAddModal());
  btnCloseModal.addEventListener('click', closeModal);
  btnCancelModal.addEventListener('click', closeModal);

  productForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveProduct();
  });
}

function openAddModal() {
  modalTitle.textContent = 'Add New Inventory Node';
  btnSaveModal.textContent = 'Insert Node';
  
  // Form resets
  productForm.reset();
  formEditId.value = '';
  formProductId.disabled = false;
  idFieldHint.textContent = 'Must be a unique identifier.';
  idFieldHint.style.color = 'var(--text-muted)';
  
  // Suggest next ID
  const arr = inventory.toArray();
  const maxId = arr.reduce((max, node) => {
    const num = parseInt(node.id, 10);
    return !isNaN(num) && num > max ? num : max;
  }, 99);
  formProductId.value = maxId + 1;

  productModal.classList.add('active');
}

function openEditModal(id) {
  const searchResult = inventory.findById(id);
  if (!searchResult.node) return;

  const node = searchResult.node;

  modalTitle.textContent = 'Modify Product Details';
  btnSaveModal.textContent = 'Save Changes';
  
  formEditId.value = node.id;
  formProductId.value = node.id;
  formProductId.disabled = true; // Cannot edit ID
  idFieldHint.textContent = 'Product ID cannot be changed.';
  idFieldHint.style.color = 'var(--text-muted)';

  formCategory.value = node.category;
  formName.value = node.name;
  formPrice.value = node.price;
  formQuantity.value = node.quantity;
  formReorder.value = node.reorderLevel;

  productModal.classList.add('active');
}

function closeModal() {
  productModal.classList.remove('active');
  currentEditingId = null;
}

function saveProduct() {
  const editId = formEditId.value;
  const id = formProductId.value.trim();
  const category = formCategory.value.trim();
  const name = formName.value.trim();
  const price = parseFloat(formPrice.value);
  const quantity = parseInt(formQuantity.value, 10);
  const reorder = parseInt(formReorder.value, 10);

  if (!id || !category || !name || isNaN(price) || isNaN(quantity) || isNaN(reorder)) {
    alert('Please fill out all fields correctly.');
    return;
  }

  // If in Add state, verify ID is unique
  if (!editId) {
    const exists = inventory.findById(id).node;
    if (exists) {
      idFieldHint.textContent = 'Error: This Product ID already exists!';
      idFieldHint.style.color = 'var(--danger)';
      formProductId.focus();
      return;
    }

    // Perform Insertion via LinkedList visual flow
    closeModal();
    triggerVisualizerInsert(id, name, category, quantity, price, reorder);
  } else {
    // Edit state: direct update
    const searchResult = inventory.findById(editId);
    if (searchResult.node) {
      const node = searchResult.node;
      node.name = name;
      node.category = category;
      node.price = price;
      node.quantity = quantity;
      node.reorderLevel = reorder;
      
      saveToLocalStorage();
      updateUI();
      closeModal();
      
      // Flash a quick log message
      writeConsole(`[UPDATE] Updated Product Node #${editId} details.`, 'success-msg');
    }
  }
}

/* ==========================================================================
   LINKED LIST VISUALIZER RENDERING
   ========================================================================== */

function renderVisualizer(activeNodeId = null, highlightNextArrowId = null) {
  visualizerNodesContainer.innerHTML = '';
  const arr = inventory.toArray();

  if (arr.length === 0) {
    visualizerNodesContainer.innerHTML = `
      <div class="empty-state" style="padding: 10px 0;">
        <i data-lucide="layers-3"></i>
        <p>Linked List is empty. Load Mock Data or insert a product to see the structure.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  arr.forEach((node, idx) => {
    const isLowStock = node.quantity <= node.reorderLevel;
    const isNodeActive = activeNodeId === node.id;
    const isNodeSuccess = activeSearchId === node.id && isNodeActive;

    // Build classes
    let cardClass = 'node-card';
    if (isNodeActive) {
      cardClass += isNodeSuccess ? ' vis-node-success' : ' vis-node-active';
    } else if (pendingInsertedId === node.id) {
      cardClass += ' vis-node-active'; // Glow yellow/purple if pending insertion
    } else if (pendingDeletedId === node.id) {
      cardClass += ' vis-node-pass';   // Grey out if pending deletion
    }

    // Build the visual container
    const nodeItem = document.createElement('div');
    nodeItem.className = 'visual-node-item';
    nodeItem.dataset.nodeId = node.id;
    
    // Node details card + pointer partition
    nodeItem.innerHTML = `
      <div class="${cardClass}" id="vis-card-${node.id}">
        <div class="node-data-area">
          <div class="node-title-row">
            <div>
              <div class="node-title" title="${node.name}">${node.name}</div>
              <div class="node-id-lbl">#${node.id}</div>
            </div>
            <span class="node-category-lbl">${node.category}</span>
          </div>
          
          <div class="node-stats-row">
            <div class="node-stat">
              <span>Price</span>
              <strong>$${node.price.toFixed(2)}</strong>
            </div>
            <div class="node-stat">
              <span>Stock</span>
              <strong style="color: ${isLowStock ? 'var(--warning)' : 'inherit'}">${node.quantity}</strong>
            </div>
          </div>
        </div>
        
        <div class="node-pointer-area">
          <span>Next</span>
          <i data-lucide="arrow-right"></i>
        </div>
      </div>
    `;

    // Add connector arrow to next item or NULL
    const connector = document.createElement('div');
    const isArrowActive = highlightNextArrowId === node.id;
    connector.className = `node-connector ${isArrowActive ? 'vis-arrow-active' : ''}`;
    connector.id = `vis-arrow-${node.id}`;

    // SVG Arrow
    connector.innerHTML = `
      <svg viewBox="0 0 60 20">
        <path d="M0,10 L54,10" />
        <path d="M48,4 L55,10 L48,16" fill="none" />
      </svg>
    `;
    nodeItem.appendChild(connector);

    visualizerNodesContainer.appendChild(nodeItem);
  });

  // Finally append NULL pointer representation
  const nullBadge = document.createElement('div');
  nullBadge.className = 'null-badge';
  nullBadge.textContent = 'NULL';
  visualizerNodesContainer.appendChild(nullBadge);

  // Position the Head label above the first node card
  positionHeadLabel();

  lucide.createIcons();
}

function positionHeadLabel() {
  const headLabel = document.getElementById('head-pointer');
  const firstCard = document.querySelector('.node-card');
  if (firstCard && headLabel) {
    headLabel.style.display = 'block';
    const rect = firstCard.getBoundingClientRect();
    const workspaceRect = document.getElementById('visualizer-workspace').getBoundingClientRect();
    
    // Calculate relative horizontal position
    const leftPos = rect.left - workspaceRect.left + document.getElementById('visualizer-workspace').scrollLeft + (rect.width / 2) - 20;
    headLabel.style.left = `${leftPos}px`;
  } else if (headLabel) {
    headLabel.style.display = 'none';
  }
}

// Keep Head position synced on window resize or container scroll
document.getElementById('visualizer-workspace').addEventListener('scroll', positionHeadLabel);
window.addEventListener('resize', positionHeadLabel);

/* ==========================================================================
   DEVELOPER TERMINAL CONSOLE LOGS
   ========================================================================== */

function writeConsole(text, typeClass = '') {
  const line = document.createElement('div');
  line.className = `console-line ${typeClass}`;
  
  const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
  line.textContent = `[${timestamp}] ${text}`;
  
  consoleBody.appendChild(line);
  // Auto-scroll console to bottom
  consoleBody.scrollTop = consoleBody.scrollHeight;
}

function clearConsole() {
  consoleBody.innerHTML = '';
  writeConsole('Console cleared.', 'system-msg');
}

/* ==========================================================================
   STEP-BY-STEP VISUAL SIMULATION ENGINE
   ========================================================================== */

function setupVisualizerControls() {
  // Clear Console Button
  btnClearConsole.addEventListener('click', clearConsole);

  // Speed Slider
  speedSlider.addEventListener('input', () => {
    animationSpeed = parseInt(speedSlider.value, 10);
    // Display in human-readable seconds e.g. 1.0s, 0.5s
    const seconds = (animationSpeed / 1000).toFixed(1);
    speedValue.textContent = `${seconds}s`;
    
    // If playing, adjust timer immediately
    if (isAnimationPlaying) {
      pauseAnimation();
      playAnimation();
    }
  });

  // Play button
  btnVisPlay.addEventListener('click', playAnimation);
  // Pause button
  btnVisPause.addEventListener('click', pauseAnimation);
  // Step button
  btnVisStep.addEventListener('click', stepForward);
  // Reset button
  btnVisReset.addEventListener('click', resetAnimation);
}

function triggerVisualizerSearch(id) {
  // Ensure we switch to Visualizer tab
  switchTab('visualizer');
  resetAnimationState();

  activeSearchId = id;
  const result = inventory.findById(id);
  animationSteps = result.steps;
  
  writeConsole(`Loaded search path for ID ${id}. Count of steps: ${animationSteps.length}`, 'system-msg');
  
  // Set controls
  btnVisPlay.disabled = false;
  btnVisStep.disabled = false;
  btnVisReset.disabled = false;
  visualizerStatus.innerHTML = `<span style="color: var(--primary)"><i data-lucide="play"></i>Ready to Search</span>`;
  lucide.createIcons();
  
  // Start playing automatically
  playAnimation();
}

function triggerVisualizerDelete(id) {
  const confirmDel = confirm(`Are you sure you want to delete Product Node #${id} using Linked List operations?`);
  if (!confirmDel) return;

  switchTab('visualizer');
  resetAnimationState();

  pendingDeletedId = id;
  // We record the steps using our helper delete routine which ALSO actually mutates the list.
  // So to prevent mutating BEFORE the visual finishes, we will actually clone/snapshot the list, 
  // perform delete on the clone to get steps, and then run the delete on the live list *only* when the animation finishes!
  // This is a beautiful pattern for visualizers.
  
  // Let's create a temp copy to get steps
  const tempInventory = new InventoryLinkedList();
  inventory.toArray().forEach(item => {
    tempInventory.insertSorted(new InventoryNode(item.id, item.name, item.category, item.quantity, item.price, item.reorderLevel), inventorySortSelect.value);
  });
  
  const result = tempInventory.deleteById(id);
  animationSteps = result.steps;
  
  writeConsole(`Loaded deletion path for ID ${id}. Count of steps: ${animationSteps.length}`, 'system-msg');
  
  // Set controls
  btnVisPlay.disabled = false;
  btnVisStep.disabled = false;
  btnVisReset.disabled = false;
  visualizerStatus.innerHTML = `<span style="color: var(--danger)"><i data-lucide="play"></i>Ready to Delete</span>`;
  lucide.createIcons();
  
  playAnimation();
}

function triggerVisualizerInsert(id, name, category, quantity, price, reorder) {
  switchTab('visualizer');
  resetAnimationState();

  pendingInsertedId = id;
  
  // Create the new node
  const newNode = new InventoryNode(id, name, category, quantity, price, reorder);
  
  // Snapshot the current list to get steps without mutating first
  const tempInventory = new InventoryLinkedList();
  inventory.toArray().forEach(item => {
    tempInventory.insertSorted(new InventoryNode(item.id, item.name, item.category, item.quantity, item.price, item.reorderLevel), inventorySortSelect.value);
  });
  
  // Get steps on snapshot
  animationSteps = tempInventory.insertSorted(newNode, inventorySortSelect.value);
  
  // Render the current list (without new node)
  renderVisualizer();
  
  // Create a floating element representing the pending node
  createFloatingNode(newNode);

  writeConsole(`Loaded insertion path for ID ${id}. Count of steps: ${animationSteps.length}`, 'system-msg');
  
  btnVisPlay.disabled = false;
  btnVisStep.disabled = false;
  btnVisReset.disabled = false;
  visualizerStatus.innerHTML = `<span style="color: var(--success)"><i data-lucide="play"></i>Ready to Insert</span>`;
  lucide.createIcons();
  
  playAnimation();
}

// Floating card display for a node about to be inserted
function createFloatingNode(node) {
  // Remove existing floating node if any
  const oldFloat = document.getElementById('floating-node');
  if (oldFloat) oldFloat.remove();

  const floatNode = document.createElement('div');
  floatNode.id = 'floating-node';
  floatNode.className = 'node-card vis-node-active';
  floatNode.style.position = 'absolute';
  floatNode.style.bottom = '15px';
  floatNode.style.left = '40px';
  floatNode.style.boxShadow = '0 0 20px rgba(99, 102, 241, 0.5)';
  floatNode.style.border = '2px dashed var(--primary)';
  floatNode.style.zIndex = '15';
  floatNode.style.transition = 'all 0.5s ease';
  
  floatNode.innerHTML = `
    <div class="node-data-area">
      <div class="node-title-row">
        <div>
          <div class="node-title">${node.name}</div>
          <div class="node-id-lbl">Pending #${node.id}</div>
        </div>
        <span class="node-category-lbl" style="background: var(--primary-glow);">${node.category}</span>
      </div>
      <div class="node-stats-row">
        <div class="node-stat">
          <span>Price</span>
          <strong>$${node.price.toFixed(2)}</strong>
        </div>
        <div class="node-stat">
          <span>Stock</span>
          <strong>${node.quantity}</strong>
        </div>
      </div>
    </div>
    <div class="node-pointer-area">
      <span>Next</span>
      <i data-lucide="arrow-right"></i>
    </div>
  `;
  
  document.getElementById('visualizer-workspace').appendChild(floatNode);
  lucide.createIcons();
}

function removeFloatingNode() {
  const floatNode = document.getElementById('floating-node');
  if (floatNode) floatNode.remove();
}

/* PLAYBACK CONTROLLERS */

function playAnimation() {
  if (isAnimationPlaying || animationSteps.length === 0) return;
  
  isAnimationPlaying = true;
  btnVisPlay.disabled = true;
  btnVisPause.disabled = false;
  btnVisStep.disabled = true;
  
  visualizerStatus.innerHTML = `<span style="color: var(--success)"><i data-lucide="loader"></i>Simulating...</span>`;
  lucide.createIcons();

  runAnimationLoop();
}

function pauseAnimation() {
  isAnimationPlaying = false;
  btnVisPlay.disabled = false;
  btnVisPause.disabled = true;
  btnVisStep.disabled = false;
  
  visualizerStatus.innerHTML = `<span style="color: var(--warning)"><i data-lucide="pause"></i>Paused</span>`;
  lucide.createIcons();

  if (animationTimer) {
    clearTimeout(animationTimer);
    animationTimer = null;
  }
}

function stepForward() {
  if (animationSteps.length === 0) return;
  executeNextStep();
}

function resetAnimation() {
  pauseAnimation();
  resetAnimationState();
  renderVisualizer();
  writeConsole('Simulation reset.', 'system-msg');
}

function resetAnimationState() {
  animationSteps = [];
  currentStepIndex = -1;
  isAnimationPlaying = false;
  activeSearchId = null;
  pendingInsertedId = null;
  pendingDeletedId = null;
  removeFloatingNode();

  btnVisPlay.disabled = true;
  btnVisPause.disabled = true;
  btnVisStep.disabled = true;
  btnVisReset.disabled = true;
  
  visualizerStatus.innerHTML = `<span style="color: var(--text-muted)">Status: Idle</span>`;
}

function runAnimationLoop() {
  if (!isAnimationPlaying) return;
  
  const hasMore = executeNextStep();
  if (hasMore) {
    animationTimer = setTimeout(runAnimationLoop, animationSpeed);
  } else {
    // Finish animation
    isAnimationPlaying = false;
    btnVisPlay.disabled = true;
    btnVisPause.disabled = true;
    btnVisStep.disabled = true;
    btnVisReset.disabled = false;
    
    visualizerStatus.innerHTML = `<span style="color: var(--success)"><i data-lucide="check-circle"></i>Finished</span>`;
    lucide.createIcons();
  }
}

/**
 * CORE STEP EXECUTOR
 * Maps the algorithmic events recorded in steps to visual CSS animations and console logs.
 */
function executeNextStep() {
  currentStepIndex++;
  
  if (currentStepIndex >= animationSteps.length) {
    // End of steps: apply final actual mutation
    finalizeSimulationAction();
    return false;
  }

  const step = animationSteps[currentStepIndex];
  
  // 1. Log text in dev console with appropriate colors
  let typeColor = '';
  if (step.type.includes('insert') || step.type.includes('found')) {
    typeColor = 'success-msg';
  } else if (step.type.includes('delete') || step.type.includes('not-found')) {
    typeColor = 'danger-msg';
  } else if (step.type.includes('compare')) {
    typeColor = 'compare-msg';
  }
  writeConsole(step.message, typeColor);

  // 2. Perform DOM highlights
  // Clear previous highlighted nodes/arrows
  clearAllVisualHighlights();

  // If there's an active node card, highlight it and center it in the scroll workspace
  if (step.nodeId) {
    highlightNodeCard(step.nodeId, 'vis-node-active');
    scrollNodeIntoView(step.nodeId);
  }

  // Handle specific step types for advanced animations
  switch (step.type) {
    case 'compare-next':
      // Highlight arrow from current to next node
      highlightConnectorArrow(step.nodeId);
      break;

    case 'traverse':
      // Highlight node we just arrived on
      highlightNodeCard(step.nodeId, 'vis-node-active');
      break;

    case 'search-found':
      highlightNodeCard(step.nodeId, 'vis-node-success');
      activeSearchId = step.nodeId;
      break;

    case 'insert-head-empty':
    case 'insert-head':
    case 'insert-middle':
      // Move floating node visually to insertion spot or slide it
      animateInsertionSpot(step);
      break;

    case 'delete-head':
    case 'delete-node':
      // Flash red and bypass links
      animateDeletionSpot(step);
      break;
  }

  return true;
}

/* SUB-STEP ANIMATION ROUTINES */

function clearAllVisualHighlights() {
  // Remove card highlights
  const cards = document.querySelectorAll('.node-card');
  cards.forEach(c => {
    c.classList.remove('vis-node-active');
    c.classList.remove('vis-node-success');
  });

  // Remove arrow highlights
  const arrows = document.querySelectorAll('.node-connector');
  arrows.forEach(a => {
    a.classList.remove('vis-arrow-active');
  });
}

function highlightNodeCard(id, className) {
  const card = document.getElementById(`vis-card-${id}`);
  if (card) {
    card.classList.add(className);
  }
}

function highlightConnectorArrow(fromId) {
  const arrow = document.getElementById(`vis-arrow-${fromId}`);
  if (arrow) {
    arrow.classList.add('vis-arrow-active');
  }
}

function scrollNodeIntoView(id) {
  const nodeItem = document.querySelector(`.visual-node-item[data-node-id="${id}"]`);
  const workspace = document.getElementById('visualizer-workspace');
  if (nodeItem && workspace) {
    const itemLeft = nodeItem.offsetLeft;
    const workspaceWidth = workspace.clientWidth;
    // Scroll to center the node
    workspace.scrollTo({
      left: itemLeft - (workspaceWidth / 2) + 120,
      behavior: 'smooth'
    });
  }
}

function animateInsertionSpot(step) {
  // Move floating node to the correct position in the row
  const floatNode = document.getElementById('floating-node');
  const workspace = document.getElementById('visualizer-workspace');
  
  if (floatNode && workspace) {
    let targetLeft = 40;
    
    if (step.type === 'insert-head' || step.type === 'insert-head-empty') {
      // Goes to the very front
      targetLeft = 40;
    } else if (step.type === 'insert-middle') {
      // Find the element before insertion
      const prevNodeItem = document.querySelector(`.visual-node-item[data-node-id="${step.nodeId}"]`);
      if (prevNodeItem) {
        targetLeft = prevNodeItem.offsetLeft + prevNodeItem.offsetWidth - 20;
      }
    }
    
    // Animate float node position
    floatNode.style.bottom = '120px'; // lift up
    floatNode.style.left = `${targetLeft}px`;
    floatNode.style.border = '2px solid var(--success)';
    floatNode.style.boxShadow = '0 0 24px rgba(16, 185, 129, 0.6)';
    
    setTimeout(() => {
      floatNode.style.bottom = '60px'; // drop down
    }, 300);
  }
}

function animateDeletionSpot(step) {
  const deletedId = step.targetId || step.nodeId; // targetId for middle, nodeId for head
  const prevId = step.nodeId; // prevId for middle, head has no prev
  
  // Highlight node to delete in red
  const card = document.getElementById(`vis-card-${deletedId}`);
  if (card) {
    card.style.borderColor = 'var(--danger)';
    card.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
    card.style.boxShadow = '0 0 24px rgba(239, 68, 68, 0.5)';
  }

  // Highlight connector bypassing it
  if (prevId && prevId !== deletedId) {
    const arrow = document.getElementById(`vis-arrow-${prevId}`);
    if (arrow) {
      arrow.classList.add('vis-arrow-active');
      arrow.querySelector('path').style.stroke = 'var(--danger)';
      arrow.style.transform = 'scaleY(1.5)';
    }
  }
}

/**
 * FINALIZE ANIMATION & MUTATE live data structures
 */
function finalizeSimulationAction() {
  // Determine final action depending on what was pending
  if (pendingInsertedId) {
    // Add pending product to the live list
    const floatNode = document.getElementById('floating-node');
    if (floatNode) {
      // Extract properties stored in dataset or just recreate from form
      const id = pendingInsertedId;
      const category = formCategory.value.trim();
      const name = formName.value.trim();
      const price = parseFloat(formPrice.value);
      const quantity = parseInt(formQuantity.value, 10);
      const reorder = parseInt(formReorder.value, 10);

      const node = new InventoryNode(id, name, category, quantity, price, reorder);
      inventory.insertSorted(node, inventorySortSelect.value);
      
      saveToLocalStorage();
      updateUI();
      writeConsole(`[SUCCESS] Product Node #${id} successfully linked into list structure!`, 'success-msg');
    }
  } else if (pendingDeletedId) {
    // Perform actual deletion from live list
    const id = pendingDeletedId;
    inventory.deleteById(id);
    
    saveToLocalStorage();
    updateUI();
    writeConsole(`[SUCCESS] Product Node #${id} successfully unlinked and garbage collected.`, 'success-msg');
  }

  // Clear pending states
  pendingInsertedId = null;
  pendingDeletedId = null;
  removeFloatingNode();

  // Final re-render visualizer to lock in standard styling
  renderVisualizer(activeSearchId);
}

/* ==========================================================================
   DATABASE / SETTINGS PANEL ACTIONS
   ========================================================================== */

function setupDbActions() {
  btnLoadMock.addEventListener('click', () => {
    loadMockData(true);
  });

  btnClearDb.addEventListener('click', () => {
    const confirmClear = confirm('Are you sure you want to delete ALL inventory products? This resets the linked list to size 0.');
    if (!confirmClear) return;
    
    inventory.clear();
    saveToLocalStorage();
    updateUI();
    renderVisualizer();
    writeConsole('Database cleared. Linked list size: 0.', 'danger-msg');
  });
}

function loadMockData(showSuccess = true) {
  inventory.clear();
  
  // Set up 5 items
  const mockItems = [
    new InventoryNode('101', 'MacBook Pro 14"', 'Electronics', 15, 1299.99, 5),
    new InventoryNode('102', 'USB-C Hub Pro', 'Electronics', 4, 29.99, 8), // Low stock alert!
    new InventoryNode('103', 'Ceramic Coffee Mug', 'Kitchenware', 45, 14.50, 10),
    new InventoryNode('104', 'Organic Green Tea Box', 'Groceries', 60, 8.99, 20),
    new InventoryNode('105', 'Ergonomic Office Chair', 'Office Supplies', 3, 189.00, 5) // Low stock alert!
  ];

  const sortCriteria = inventorySortSelect.value || 'id';

  mockItems.forEach(item => {
    inventory.insertSorted(item, sortCriteria);
  });

  saveToLocalStorage();
  updateUI();
  renderVisualizer();
  
  if (showSuccess) {
    writeConsole('Loaded 5 mock product nodes into sorted linked list.', 'success-msg');
    alert('Mock inventory database loaded successfully!');
  }
}
