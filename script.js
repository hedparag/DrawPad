/**
 * Online Drawing Pad (Teaching Blackboard) - Multi-Tab Version
 * Client-side drawing canvas with mouse and touch support,
 * custom themes, multi-board/tab management, undo states, and exporting.
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const appContainer = document.querySelector('.app-container');
  const workspace = document.querySelector('.workspace');
  const canvas = document.getElementById('paint-canvas');
  const ctx = canvas.getContext('2d');
  
  // Header Buttons
  const btnUndo = document.getElementById('btn-undo');
  const btnClear = document.getElementById('btn-clear');
  const btnDownload = document.getElementById('btn-download');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnExitFullscreenFloat = document.getElementById('btn-exit-fullscreen-float');
  
  // Top Menu-bar Buttons
  const menuNewBoard = document.getElementById('menu-new-board');
  const menuDownload = document.getElementById('menu-download');
  const menuClear = document.getElementById('menu-clear');
  const menuUndo = document.getElementById('menu-undo');
  const menuFullscreen = document.getElementById('menu-fullscreen');
  
  // Tools
  const toolPencil = document.getElementById('tool-pencil');
  const toolEraser = document.getElementById('tool-eraser');
  
  // Colors
  const colorSwatches = document.querySelectorAll('.color-swatch');
  const colorPicker = document.getElementById('color-picker');
  const colorPreview = document.getElementById('color-preview');
  
  // Brush Size
  const brushSizeSlider = document.getElementById('brush-size');
  const brushSizeVal = document.getElementById('brush-size-val');
  const brushSizePreview = document.getElementById('brush-size-preview');
  
  // Canvas Background Toggle
  const bgWhiteBtn = document.getElementById('bg-white');
  const bgGrayBtn = document.getElementById('bg-gray');

  // Collapsible Toolbar Toggles
  const btnToggleToolbar = document.getElementById('btn-toggle-toolbar');
  const toolbarContainer = document.getElementById('toolbar-container');

  // Tabs DOM Elements
  const tabsList = document.getElementById('tabs-list');
  const btnAddTab = document.getElementById('btn-add-tab');

  // App Drawing State
  let isDrawing = false;
  let currentTool = 'pencil'; // 'pencil' | 'eraser'
  let currentColor = '#1e293b';
  let currentSize = 5;
  let currentBg = 'white'; // 'white' | 'gray'
  
  // Coordinates
  let lastX = 0;
  let lastY = 0;
  let prevMidX = 0;
  let prevMidY = 0;
  
  // Tabs State
  const historyLimit = 25;
  let tabs = [];
  let activeTabId = null;
  let undoStack = []; // Current active tab's undo stack

  /**
   * Creates a new tab object
   */
  function createTabObject(id, name, bg = 'white') {
    const offscreenCanvas = document.createElement('canvas');
    return {
      id: id,
      name: name,
      canvas: offscreenCanvas,
      undoStack: [],
      currentBg: bg
    };
  }

  /**
   * Initializes the Canvas size and sets up initial board tab
   */
  function initApp() {
    // Setup initial tab
    const initialId = Date.now().toString();
    const initialTab = createTabObject(initialId, 'Board 1', 'white');
    tabs.push(initialTab);
    activeTabId = initialId;

    // Resize and set sizes
    resizeCanvasViewport();
    
    // Save empty state to initial tab
    saveState();
    
    // Render tabs panel
    renderTabs();
    updateBrushSizePreview();
  }

  /**
   * Resizes the main canvas viewport and all tab offscreen canvases without losing drawings
   */
  function resizeCanvasViewport() {
    const container = canvas.parentElement;
    const width = container.clientWidth;
    const height = container.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    
    // 1. If active tab is initialized, snapshot current canvas
    let currentDrawingCopy = null;
    if (activeTabId) {
      currentDrawingCopy = document.createElement('canvas');
      currentDrawingCopy.width = canvas.width;
      currentDrawingCopy.height = canvas.height;
      currentDrawingCopy.getContext('2d').drawImage(canvas, 0, 0);
    }
    
    // 2. Resize Main Canvas
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // 3. Resize all tabs offscreen canvases
    tabs.forEach(tab => {
      if (tab.id === activeTabId && currentDrawingCopy) {
        // Update active tab canvas with the snapshot
        tab.canvas.width = canvas.width;
        tab.canvas.height = canvas.height;
        tab.canvas.getContext('2d').drawImage(currentDrawingCopy, 0, 0);
      } else {
        // For inactive tabs, resize and scale old content
        const temp = document.createElement('canvas');
        temp.width = tab.canvas.width;
        temp.height = tab.canvas.height;
        temp.getContext('2d').drawImage(tab.canvas, 0, 0);
        
        tab.canvas.width = canvas.width;
        tab.canvas.height = canvas.height;
        
        if (temp.width > 0 && temp.height > 0) {
          tab.canvas.getContext('2d').drawImage(temp, 0, 0, temp.width, temp.height, 0, 0, canvas.width, canvas.height);
        }
      }
    });
    
    // 4. Restore active tab drawing to main canvas
    if (activeTabId) {
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        ctx.drawImage(activeTab.canvas, 0, 0, canvas.width / dpr, canvas.height / dpr);
        
        // Re-align last state in the undo history stack to new size
        if (undoStack.length > 0) {
          const state = ctx.getImageData(0, 0, canvas.width, canvas.height);
          undoStack[undoStack.length - 1] = state;
        }
      }
    }
    
    updateCanvasStyle();
  }

  /**
   * Updates brush size display and dynamic preview indicator
   */
  function updateBrushSizePreview() {
    brushSizeVal.textContent = `${currentSize}px`;
    brushSizePreview.style.width = `${currentSize}px`;
    brushSizePreview.style.height = `${currentSize}px`;
    
    if (currentTool === 'eraser') {
      brushSizePreview.style.backgroundColor = '#94a3b8';
      brushSizePreview.style.border = '1px solid #475569';
    } else {
      brushSizePreview.style.backgroundColor = currentColor;
      brushSizePreview.style.border = 'none';
    }
  }

  /**
   * Syncs active background classes on canvas
   */
  function updateCanvasStyle() {
    canvas.className = `bg-${currentBg}`;
    canvas.style.cursor = currentTool === 'eraser' ? 'cell' : 'crosshair';
    
    // Update theme toggle buttons
    if (currentBg === 'white') {
      bgWhiteBtn.classList.add('active');
      bgGrayBtn.classList.remove('active');
    } else {
      bgGrayBtn.classList.add('active');
      bgWhiteBtn.classList.remove('active');
    }
  }

  /**
   * Saves snapshot of canvas to local Undo stack
   */
  function saveState() {
    if (undoStack.length >= historyLimit) {
      undoStack.shift();
    }
    const state = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undoStack.push(state);
    
    // Sync current state into the active tab's offscreen canvas
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) {
      activeTab.canvas.width = canvas.width;
      activeTab.canvas.height = canvas.height;
      activeTab.canvas.getContext('2d').drawImage(canvas, 0, 0);
      activeTab.undoStack = [...undoStack];
    }
    
    btnUndo.disabled = undoStack.length <= 1;
  }

  /**
   * Reverts to the previous canvas state
   */
  function undo() {
    if (undoStack.length > 1) {
      undoStack.pop();
      const prevState = undoStack[undoStack.length - 1];
      ctx.putImageData(prevState, 0, 0);
      
      // Update active tab offscreen representation
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        activeTab.canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        activeTab.canvas.getContext('2d').drawImage(canvas, 0, 0);
        activeTab.undoStack = [...undoStack];
      }
      
      btnUndo.disabled = undoStack.length <= 1;
    }
  }

  /**
   * Gets absolute coordinates on the canvas regardless of viewport/device scale
   */
  function getCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }



  // ==========================================================================
  // Multi-Tab Management Logic
  // ==========================================================================

  function renderTabs() {
    tabsList.innerHTML = '';
    
    tabs.forEach(tab => {
      const tabItem = document.createElement('div');
      tabItem.className = `tab-item${tab.id === activeTabId ? ' active' : ''}`;
      tabItem.dataset.id = tab.id;
      
      const titleSpan = document.createElement('span');
      titleSpan.className = 'tab-title';
      titleSpan.textContent = tab.name;
      titleSpan.contentEditable = 'false';
      titleSpan.title = "Double click to rename board";
      
      // Prevent drawing / shortcut events while renaming
      titleSpan.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          titleSpan.blur();
        }
      });
      
      titleSpan.addEventListener('blur', () => {
        titleSpan.contentEditable = 'false';
        const newName = titleSpan.textContent.trim();
        if (newName) {
          tab.name = newName;
        } else {
          titleSpan.textContent = tab.name;
        }
      });

      titleSpan.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        titleSpan.contentEditable = 'true';
        titleSpan.focus();
        
        // Highlight selection for easy renaming
        const range = document.createRange();
        range.selectNodeContents(titleSpan);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      });

      titleSpan.addEventListener('click', (e) => {
        // Prevent tab switching from propagating when active editor is focused
        if (titleSpan.contentEditable === 'true') {
          e.stopPropagation();
        }
      });
      
      tabItem.appendChild(titleSpan);
      
      // Close button
      const closeBtn = document.createElement('button');
      closeBtn.className = 'close-tab-btn';
      closeBtn.innerHTML = `
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      `;
      closeBtn.title = "Delete Board";
      
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // Avoid switching tabs triggers
        deleteTab(tab.id);
      });
      
      tabItem.appendChild(closeBtn);
      
      // Tab Selection click
      tabItem.addEventListener('click', (e) => {
        if (e.target !== closeBtn && !titleSpan.contains(e.target)) {
          switchTab(tab.id);
        }
      });
      
      tabsList.appendChild(tabItem);
    });
  }

  function switchTab(newTabId) {
    if (activeTabId === newTabId) return;
    
    // 1. Save current active tab state to its offscreen canvas
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) {
      activeTab.canvas.width = canvas.width;
      activeTab.canvas.height = canvas.height;
      activeTab.canvas.getContext('2d').drawImage(canvas, 0, 0);
      activeTab.undoStack = [...undoStack];
      activeTab.currentBg = currentBg;
    }
    
    // 2. Swap active ID
    activeTabId = newTabId;
    const nextTab = tabs.find(t => t.id === activeTabId);
    
    if (nextTab) {
      currentBg = nextTab.currentBg;
      updateCanvasStyle();
      
      // Clear main canvas & restore drawing
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dpr = window.devicePixelRatio || 1;
      ctx.drawImage(nextTab.canvas, 0, 0, canvas.width / dpr, canvas.height / dpr);
      
      // Restore undo history
      undoStack = [...nextTab.undoStack];
      btnUndo.disabled = undoStack.length <= 1;
    }
    
    renderTabs();
  }

  function addTab() {
    // Save current active tab state first
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) {
      activeTab.canvas.width = canvas.width;
      activeTab.canvas.height = canvas.height;
      activeTab.canvas.getContext('2d').drawImage(canvas, 0, 0);
      activeTab.undoStack = [...undoStack];
      activeTab.currentBg = currentBg;
    }

    const newId = Date.now().toString();
    const tabName = `Board ${tabs.length + 1}`;
    const newTab = createTabObject(newId, tabName, 'white');
    
    // Initialize size of the offscreen canvas
    newTab.canvas.width = canvas.width;
    newTab.canvas.height = canvas.height;

    tabs.push(newTab);
    activeTabId = newId;
    
    // Set default drawing settings
    currentBg = 'white';
    updateCanvasStyle();
    
    // Clear viewport
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Set clean first undo history state
    undoStack = [];
    saveState();
    
    renderTabs();
    
    // Scroll tabs bar to the end
    setTimeout(() => {
      tabsList.scrollLeft = tabsList.scrollWidth;
    }, 50);
  }

  function deleteTab(tabIdToDelete) {
    if (tabs.length <= 1) {
      alert("You must keep at least one active board.");
      return;
    }
    
    const confirmation = confirm("Are you sure you want to delete this whiteboard? All drawings on it will be lost.");
    if (!confirmation) return;
    
    const targetIdx = tabs.findIndex(t => t.id === tabIdToDelete);
    if (targetIdx === -1) return;
    
    tabs.splice(targetIdx, 1);
    
    // If we closed the active tab, switch focus to another remaining tab
    if (activeTabId === tabIdToDelete) {
      const fallbackIdx = Math.max(0, targetIdx - 1);
      const fallbackTab = tabs[fallbackIdx];
      
      activeTabId = fallbackTab.id;
      currentBg = fallbackTab.currentBg;
      updateCanvasStyle();
      
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dpr = window.devicePixelRatio || 1;
      ctx.drawImage(fallbackTab.canvas, 0, 0, canvas.width / dpr, canvas.height / dpr);
      
      undoStack = [...fallbackTab.undoStack];
      btnUndo.disabled = undoStack.length <= 1;
    }
    
    renderTabs();
  }

  // ==========================================================================
  // Event Listeners: Drawing (Mouse & Touch)
  // ==========================================================================

  function startDrawing(e) {
    // Avoid drawing if the event came from tab renames or blur actions
    if (e.target.closest('.tabs-bar') || e.target.closest('.toolbar-container')) return;
    
    isDrawing = true;
    const coords = getCoordinates(e);
    lastX = coords.x;
    lastY = coords.y;
    prevMidX = coords.x;
    prevMidY = coords.y;
    
    // Draw a single dot immediately on click/press
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    ctx.lineTo(coords.x, coords.y);
    
    if (currentTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = currentSize * 2;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = currentSize;
    }
    
    ctx.stroke();
  }

  function performDrawing(e) {
    if (!isDrawing) return;
    e.preventDefault();
    
    const coords = getCoordinates(e);
    
    // Smooth curves using midpoint quadratic interpolation
    const midX = (lastX + coords.x) / 2;
    const midY = (lastY + coords.y) / 2;
    
    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.quadraticCurveTo(lastX, lastY, midX, midY);
    
    if (currentTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = currentSize * 2;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = currentSize;
    }
    
    ctx.stroke();
    
    // Advance tracking points
    prevMidX = midX;
    prevMidY = midY;
    lastX = coords.x;
    lastY = coords.y;
  }

  function stopDrawing() {
    if (isDrawing) {
      isDrawing = false;
      saveState();
    }
  }

  // Mouse Handlers
  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', performDrawing);
  window.addEventListener('mouseup', stopDrawing);

  // Touch Handlers
  canvas.addEventListener('touchstart', startDrawing);
  canvas.addEventListener('touchmove', performDrawing, { passive: false });
  window.addEventListener('touchend', stopDrawing);

  // ==========================================================================
  // Event Listeners: Tools & Controls
  // ==========================================================================

  toolPencil.addEventListener('click', () => {
    currentTool = 'pencil';
    toolPencil.classList.add('active');
    toolEraser.classList.remove('active');
    updateCanvasStyle();
    updateBrushSizePreview();
  });

  toolEraser.addEventListener('click', () => {
    currentTool = 'eraser';
    toolEraser.classList.add('active');
    toolPencil.classList.remove('active');
    updateCanvasStyle();
    updateBrushSizePreview();
  });

  colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      currentTool = 'pencil';
      toolPencil.classList.add('active');
      toolEraser.classList.remove('active');
      
      colorSwatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      
      currentColor = swatch.getAttribute('data-color');
      colorPicker.value = currentColor;
      colorPreview.style.backgroundColor = currentColor;
      
      updateCanvasStyle();
      updateBrushSizePreview();
    });
  });

  colorPicker.addEventListener('input', (e) => {
    currentTool = 'pencil';
    toolPencil.classList.add('active');
    toolEraser.classList.remove('active');
    colorSwatches.forEach(s => s.classList.remove('active'));
    
    currentColor = e.target.value;
    colorPreview.style.backgroundColor = currentColor;
    
    updateCanvasStyle();
    updateBrushSizePreview();
  });

  brushSizeSlider.addEventListener('input', (e) => {
    currentSize = parseInt(e.target.value, 10);
    updateBrushSizePreview();
  });

  bgWhiteBtn.addEventListener('click', () => {
    currentBg = 'white';
    updateCanvasStyle();
    // Persist bg choice to active tab
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) activeTab.currentBg = 'white';
  });

  bgGrayBtn.addEventListener('click', () => {
    currentBg = 'gray';
    updateCanvasStyle();
    // Persist bg choice to active tab
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) activeTab.currentBg = 'gray';
  });

  // Add tab button action
  btnAddTab.addEventListener('click', addTab);

  // Toggle collapsible toolbar
  if (btnToggleToolbar && toolbarContainer) {
    btnToggleToolbar.addEventListener('click', () => {
      toolbarContainer.classList.toggle('collapsed');
      if (workspace) workspace.classList.toggle('toolbar-collapsed');
      
      // Wait for transition to complete, then resize canvas
      setTimeout(resizeCanvasViewport, 260);
    });
  }

  // ==========================================================================
  // Header Actions
  // ==========================================================================

  btnUndo.addEventListener('click', undo);

  btnClear.addEventListener('click', () => {
    const confirmation = confirm('Are you sure you want to clear this whiteboard? This action cannot be undone.');
    if (confirmation) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      saveState();
    }
  });

  btnDownload.addEventListener('click', () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const exportCtx = exportCanvas.getContext('2d');

    const bgFill = currentBg === 'gray' ? '#f1f5f9' : '#ffffff';
    exportCtx.fillStyle = bgFill;
    exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    exportCtx.drawImage(canvas, 0, 0);

    // Get active tab name for dynamic output filename
    const activeTab = tabs.find(t => t.id === activeTabId);
    const filename = activeTab ? `${activeTab.name.toLowerCase().replace(/\s+/g, '-')}.png` : 'drawing-pad.png';

    const link = document.createElement('a');
    link.download = filename;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  });

  // Top Menu Actions Bindings
  if (menuNewBoard) menuNewBoard.addEventListener('click', addTab);
  if (menuUndo) menuUndo.addEventListener('click', undo);
  if (menuClear) menuClear.addEventListener('click', () => btnClear.click());
  if (menuDownload) menuDownload.addEventListener('click', () => btnDownload.click());
  if (menuFullscreen) menuFullscreen.addEventListener('click', toggleFullscreen);

  // ==========================================================================
  // Full Screen Actions
  // ==========================================================================

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      appContainer.requestFullscreen()
        .then(() => {
          appContainer.classList.add('fullscreen-active');
          updateFullscreenUI(true);
        })
        .catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
    } else {
      document.exitFullscreen()
        .then(() => {
          appContainer.classList.remove('fullscreen-active');
          updateFullscreenUI(false);
        });
    }
  }

  function updateFullscreenUI(isFullscreen) {
    const iconEnter = btnFullscreen.querySelector('.icon-enter');
    const iconExit = btnFullscreen.querySelector('.icon-exit');
    const label = btnFullscreen.querySelector('span');
    
    if (isFullscreen) {
      iconEnter.style.display = 'none';
      iconExit.style.display = 'inline';
      label.textContent = 'Exit Full';
    } else {
      iconEnter.style.display = 'inline';
      iconExit.style.display = 'none';
      label.textContent = 'Full Screen';
    }
    
    // Automatically trigger viewport canvas adjustment
    setTimeout(resizeCanvasViewport, 100);
  }

  // Handle standard browser fullscreen changes (e.g., ESC key press)
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      appContainer.classList.remove('fullscreen-active');
      updateFullscreenUI(false);
    } else {
      appContainer.classList.add('fullscreen-active');
      updateFullscreenUI(true);
    }
  });

  btnFullscreen.addEventListener('click', toggleFullscreen);
  btnExitFullscreenFloat.addEventListener('click', toggleFullscreen);

  // ==========================================================================
  // Window Resize & Keyboard Shortcuts
  // ==========================================================================

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(resizeCanvasViewport, 150);
  });

  window.addEventListener('keydown', (e) => {
    // Disable shortcuts if typing in editable tab title
    if (document.activeElement.classList.contains('tab-title')) return;
    
    // Ctrl+Z Undo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      undo();
    }
    
    // Full Screen Toggle keybind override
    if (e.key === 'F11') {
      // Allow browser native or app override
      // Usually F11 does native fullscreen, but we listen to fullscreenchange event to capture it anyway.
    }
  });

  // Run init
  initApp();
});
