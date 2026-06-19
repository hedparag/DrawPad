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
  const toolSelect = document.getElementById('tool-select');
  const toolPencil = document.getElementById('tool-pencil');
  const toolEraserArea = document.getElementById('tool-eraser-area');
  const toolEraserShape = document.getElementById('tool-eraser-shape');
  const shapesDropdownTrigger = document.getElementById('shapes-dropdown-trigger');
  const shapeSelectBtns = document.querySelectorAll('.shape-select-btn');
  
  // Colors
  const colorSwatches = document.querySelectorAll('.color-swatch');
  const colorPicker = document.getElementById('color-picker');
  const colorPreview = document.getElementById('color-preview');
  const colorPreviewCustom = document.getElementById('color-preview-custom');
  
  // Brush Size
  const brushSizeSlider = document.getElementById('brush-size');
  const brushSizeVal = document.getElementById('brush-size-val');
  const brushSizePreview = document.getElementById('brush-size-preview');
  
  // Theme Toggle Dropdown
  const themeDropdownTrigger = document.getElementById('theme-dropdown-trigger');
  const themePreview = document.getElementById('theme-preview');
  const themeSelectBtns = document.querySelectorAll('.theme-select-btn');

  // Collapsible Toolbar Toggles
  const btnToggleToolbar = document.getElementById('btn-toggle-toolbar');
  const toolbarContainer = document.getElementById('toolbar-container');

  // Tabs DOM Elements
  const tabsList = document.getElementById('tabs-list');
  const btnAddTab = document.getElementById('btn-add-tab');

  // App Drawing State
  let isDrawing = false;
  let currentTool = 'pencil'; // 'pencil' | 'eraser-area' | 'eraser-shape' | 'select'
  let currentColor = '#ffffff';
  let currentSize = 5;
  let currentBg = 'green'; // 'green' | 'white' | 'gray' | 'dark'
  let activeStroke = null; // Vector structure of current draw stroke
  
  // Panning State
  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let initialPanX = 0;
  let initialPanY = 0;
  let panX = 0;
  let panY = 0;
  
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
  
  // Selected shape state for editing (translation / resizing)
  let selectedShape = null;
  let activeHandle = null; // 'move' | 'rot' | 'tl' | 'tr' | 'br' | 'bl' | 'tm' | 'bm' | 'lm' | 'rm' | null
  let dragStartMouse = { x: 0, y: 0 };
  let dragStartShapeData = {};
  
  /**
   * Creates a new tab object storing vector shapes
   */
  function createTabObject(id, name, bg = 'green') {
    return {
      id: id,
      name: name,
      shapes: [],
      undoStack: [],
      currentBg: bg,
      panX: 0,
      panY: 0
    };
  }

  /**
   * Initializes the Canvas size and sets up initial board tab
   */
  function initApp() {
    // Setup initial tab
    const initialId = Date.now().toString();
    const initialTab = createTabObject(initialId, 'Board 1', 'green');
    tabs.push(initialTab);
    activeTabId = initialId;
    panX = 0;
    panY = 0;

    // Resize and set sizes
    resizeCanvasViewport();
    
    // Save empty state to initial tab
    saveState();
    
    // Render tabs panel
    renderTabs();
    updateBrushSizePreview();
  }

  /**
   * Resizes the main canvas viewport and redraws the vectors scale-independently
   */
  function resizeCanvasViewport() {
    const container = canvas.parentElement;
    const width = container.clientWidth;
    const height = container.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    
    // Resize main canvas
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    updateCanvasStyle();
    redrawCanvas();
  }

  /**
   * Updates brush size display and dynamic preview indicator
   */
  function updateBrushSizePreview() {
    brushSizeVal.textContent = `${currentSize}px`;
    brushSizePreview.style.width = `${currentSize}px`;
    brushSizePreview.style.height = `${currentSize}px`;
    
    if (currentTool === 'eraser-area' || currentTool === 'eraser-shape') {
      brushSizePreview.style.backgroundColor = '#94a3b8';
      brushSizePreview.style.border = '1px solid #475569';
    } else {
      brushSizePreview.style.backgroundColor = currentColor;
      brushSizePreview.style.border = 'none';
    }
  }

  function updateCanvasStyle() {
    canvas.className = `bg-${currentBg}`;
    if (isPanning) {
      canvas.style.cursor = 'grabbing';
    } else if (currentTool === 'select') {
      canvas.style.cursor = 'move';
    } else {
      canvas.style.cursor = (currentTool === 'eraser-area' || currentTool === 'eraser-shape') ? 'cell' : 'crosshair';
    }
    
    // Sync theme dropdown trigger and items
    if (themePreview && themeDropdownTrigger) {
      themePreview.className = `theme-preview-circle bg-${currentBg}`;
      
      const labelSpan = themeDropdownTrigger.querySelector('span:not(#theme-preview)');
      let themeLabel = 'Green Board';
      if (currentBg === 'white') themeLabel = 'Whiteboard';
      else if (currentBg === 'gray') themeLabel = 'Light Gray';
      else if (currentBg === 'dark') themeLabel = 'Dark Slate';
      if (labelSpan) labelSpan.textContent = themeLabel;
    }
    
    themeSelectBtns.forEach(btn => {
      if (btn.dataset.theme === currentBg) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  /**
   * Saves snapshot of shapes array to local Undo stack
   */
  function saveState() {
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab) return;

    // Deep copy shapes array to prevent reference pollution
    const shapesSnapshot = JSON.parse(JSON.stringify(activeTab.shapes));
    
    if (undoStack.length >= historyLimit) {
      undoStack.shift();
    }
    undoStack.push(shapesSnapshot);
    
    activeTab.undoStack = [...undoStack];
    btnUndo.disabled = undoStack.length <= 1;
  }

  /**
   * Reverts to the previous shapes snapshot
   */
  function undo() {
    if (undoStack.length > 1) {
      undoStack.pop();
      const prevState = undoStack[undoStack.length - 1];
      
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        activeTab.shapes = JSON.parse(JSON.stringify(prevState));
        activeTab.undoStack = [...undoStack];
      }
      
      btnUndo.disabled = undoStack.length <= 1;
      redrawCanvas();
    }
  }

  /**
   * Computes the shortest distance from point p to line segment (a, b)
   */
  function getDistanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    
    if (dx === 0 && dy === 0) {
      return Math.hypot(p.x - a.x, p.y - a.y);
    }
    
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    t = Math.max(0, Math.min(1, t));
    
    const closestX = a.x + t * dx;
    const closestY = a.y + t * dy;
    
    return Math.hypot(p.x - closestX, p.y - closestY);
  }

  /**
   * Computes the bounding box of a single shape
   */
  function getShapeBounds(shape) {
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    const halfSize = shape.size / 2;

    if ((shape.type === 'pencil' || shape.type === 'eraser-area') && shape.points && shape.points.length > 0) {
      shape.points.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      });
    } else if (['line', 'rectangle', 'triangle'].includes(shape.type) && shape.startPoint && shape.endPoint) {
      const xs = [shape.startPoint.x, shape.endPoint.x];
      const ys = [shape.startPoint.y, shape.endPoint.y];
      minX = Math.min(...xs);
      maxX = Math.max(...xs);
      minY = Math.min(...ys);
      maxY = Math.max(...ys);
    } else if (shape.type === 'circle' && shape.startPoint && shape.endPoint) {
      const r = Math.hypot(shape.endPoint.x - shape.startPoint.x, shape.endPoint.y - shape.startPoint.y);
      minX = shape.startPoint.x - r;
      maxX = shape.startPoint.x + r;
      minY = shape.startPoint.y - r;
      maxY = shape.startPoint.y + r;
    } else if (shape.type === 'polygon' && shape.startPoint && shape.endPoint) {
      const cx = shape.startPoint.x;
      const cy = shape.startPoint.y;
      const r = Math.hypot(shape.endPoint.x - cx, shape.endPoint.y - cy);
      minX = cx - r;
      maxX = cx + r;
      minY = cy - r;
      maxY = cy + r;
    } else if (shape.type === 'curve' && shape.startPoint && shape.endPoint) {
      const dx = shape.endPoint.x - shape.startPoint.x;
      const dy = shape.endPoint.y - shape.startPoint.y;
      const midX = (shape.startPoint.x + shape.endPoint.x) / 2;
      const midY = (shape.startPoint.y + shape.endPoint.y) / 2;
      const length = Math.hypot(dx, dy);
      const offset = length * 0.25;
      const cx = midX - dy * (offset / (length || 1));
      const cy = midY + dx * (offset / (length || 1));
      
      const xs = [shape.startPoint.x, shape.endPoint.x, cx];
      const ys = [shape.startPoint.y, shape.endPoint.y, cy];
      minX = Math.min(...xs);
      maxX = Math.max(...xs);
      minY = Math.min(...ys);
      maxY = Math.max(...ys);
    }

    return {
      minX: minX - halfSize,
      maxX: maxX + halfSize,
      minY: minY - halfSize,
      maxY: maxY + halfSize
    };
  }

  /**
   * Transforms screen coordinates into the shape's local unrotated coordinate space
   */
  function getLocalCoordinates(x, y, shape) {
    if (shape.cx === undefined) {
      const bounds = getShapeBounds(shape);
      shape.cx = (bounds.minX + bounds.maxX) / 2;
      shape.cy = (bounds.minY + bounds.maxY) / 2;
      shape.tx = 0;
      shape.ty = 0;
      shape.scaleX = 1;
      shape.scaleY = 1;
      shape.rotation = 0;
    }
    
    // Undo translation
    let lx = x - shape.tx;
    let ly = y - shape.ty;
    
    // Undo rotation
    if (shape.rotation !== 0) {
      const cos = Math.cos(-shape.rotation);
      const sin = Math.sin(-shape.rotation);
      const dx = lx - shape.cx;
      const dy = ly - shape.cy;
      lx = shape.cx + dx * cos - dy * sin;
      ly = shape.cy + dx * sin + dy * cos;
    }
    
    // Undo scale
    if (shape.scaleX !== 0 && shape.scaleY !== 0) {
      lx = shape.cx + (lx - shape.cx) / shape.scaleX;
      ly = shape.cy + (ly - shape.cy) / shape.scaleY;
    }
    
    return { x: lx, y: ly };
  }

  /**
   * Transforms local shape coordinates back to screen space (applying scale, rotation, translation)
   */
  function localToScreen(lx, ly, shape) {
    if (shape.cx === undefined) {
      const bounds = getShapeBounds(shape);
      shape.cx = (bounds.minX + bounds.maxX) / 2;
      shape.cy = (bounds.minY + bounds.maxY) / 2;
      shape.tx = 0;
      shape.ty = 0;
      shape.scaleX = 1;
      shape.scaleY = 1;
      shape.rotation = 0;
    }
    
    // Apply scale
    let sx = shape.cx + (lx - shape.cx) * shape.scaleX;
    let sy = shape.cy + (ly - shape.cy) * shape.scaleY;
    
    // Apply rotation
    if (shape.rotation !== 0) {
      const cos = Math.cos(shape.rotation);
      const sin = Math.sin(shape.rotation);
      const dx = sx - shape.cx;
      const dy = sy - shape.cy;
      sx = shape.cx + dx * cos - dy * sin;
      sy = shape.cy + dx * sin + dy * cos;
    }
    
    // Apply translation
    sx += shape.tx;
    sy += shape.ty;
    
    return { x: sx, y: sy };
  }

  /**
   * Renders bounding-box dashed borders and interactive grab handles around the selected shape
   */
  function drawSelectionBox(shape) {
    ctx.save();
    ctx.translate(panX, panY);
    
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    
    const bounds = getShapeBounds(shape);
    
    // Draw rotated outline box
    const localHandles = {
      tl: { x: bounds.minX, y: bounds.minY },
      tr: { x: bounds.maxX, y: bounds.minY },
      br: { x: bounds.maxX, y: bounds.maxY },
      bl: { x: bounds.minX, y: bounds.maxY },
      tm: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY },
      bm: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.maxY },
      lm: { x: bounds.minX, y: (bounds.minY + bounds.maxY) / 2 },
      rm: { x: bounds.maxX, y: (bounds.minY + bounds.maxY) / 2 },
      rot: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY - 24 }
    };
    
    const screenHandles = {};
    for (const key in localHandles) {
      screenHandles[key] = localToScreen(localHandles[key].x, localHandles[key].y, shape);
    }
    
    ctx.beginPath();
    ctx.moveTo(screenHandles.tl.x, screenHandles.tl.y);
    ctx.lineTo(screenHandles.tr.x, screenHandles.tr.y);
    ctx.lineTo(screenHandles.br.x, screenHandles.br.y);
    ctx.lineTo(screenHandles.bl.x, screenHandles.bl.y);
    ctx.closePath();
    ctx.stroke();
    
    // Connect rot to top middle
    ctx.beginPath();
    ctx.moveTo(screenHandles.tm.x, screenHandles.tm.y);
    ctx.lineTo(screenHandles.rot.x, screenHandles.rot.y);
    ctx.stroke();
    
    // Draw handles
    ctx.setLineDash([]);
    ctx.fillStyle = '#6366f1';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    
    const handleSize = 6;
    for (const key in screenHandles) {
      if (key === 'rot') {
        ctx.fillStyle = '#10b981'; // Green for rotation handle
      } else {
        ctx.fillStyle = '#6366f1'; // Violet for stretch/scale handles
      }
      ctx.beginPath();
      ctx.arc(screenHandles[key].x, screenHandles[key].y, handleSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    
    ctx.restore();
  }

  /**
   * Erases a whole shape if the coordinates overlap any segments of it
   */
  function eraseAtPoint(x, y) {
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab || !activeTab.shapes) return;

    let hitIndex = -1;
    // Eraser brush radius. Bigger sizing allows easier hits.
    const tolerance = Math.max(12, currentSize * 1.5);

    // Look from newest to oldest shape to prioritize top drawings
    for (let s = activeTab.shapes.length - 1; s >= 0; s--) {
      const shape = activeTab.shapes[s];
      
      // Transform pointer to the shape's local unrotated space
      const localCoords = getLocalCoordinates(x, y, shape);
      const lx = localCoords.x;
      const ly = localCoords.y;
      
      if (shape.type === 'pencil' && shape.points.length > 0) {
        if (shape.points.length === 1) {
          const dist = Math.hypot(lx - shape.points[0].x, ly - shape.points[0].y);
          if (dist < (shape.size / 2) + tolerance) {
            hitIndex = s;
            break;
          }
        } else {
          for (let p = 0; p < shape.points.length - 1; p++) {
            const dist = getDistanceToSegment({ x: lx, y: ly }, shape.points[p], shape.points[p + 1]);
            if (dist < (shape.size / 2) + tolerance) {
              hitIndex = s;
              break;
            }
          }
        }
      } else if (shape.type === 'line' && shape.startPoint && shape.endPoint) {
        const dist = getDistanceToSegment({ x: lx, y: ly }, shape.startPoint, shape.endPoint);
        if (dist < (shape.size / 2) + tolerance) {
          hitIndex = s;
          break;
        }
      } else if (shape.type === 'rectangle' && shape.startPoint && shape.endPoint) {
        const x1 = shape.startPoint.x;
        const y1 = shape.startPoint.y;
        const x2 = shape.endPoint.x;
        const y2 = shape.endPoint.y;
        const d1 = getDistanceToSegment({ x: lx, y: ly }, { x: x1, y: y1 }, { x: x2, y: y1 });
        const d2 = getDistanceToSegment({ x: lx, y: ly }, { x: x2, y: y1 }, { x: x2, y: y2 });
        const d3 = getDistanceToSegment({ x: lx, y: ly }, { x: x2, y: y2 }, { x: x1, y: y2 });
        const d4 = getDistanceToSegment({ x: lx, y: ly }, { x: x1, y: y2 }, { x: x1, y: y1 });
        const dist = Math.min(d1, d2, d3, d4);
        if (dist < (shape.size / 2) + tolerance) {
          hitIndex = s;
          break;
        }
      } else if (shape.type === 'circle' && shape.startPoint && shape.endPoint) {
        const r = Math.hypot(shape.endPoint.x - shape.startPoint.x, shape.endPoint.y - shape.startPoint.y);
        const dist = Math.abs(Math.hypot(lx - shape.startPoint.x, ly - shape.startPoint.y) - r);
        if (dist < (shape.size / 2) + tolerance) {
          hitIndex = s;
          break;
        }
      } else if (shape.type === 'triangle' && shape.startPoint && shape.endPoint) {
        const x1 = shape.startPoint.x;
        const y1 = shape.startPoint.y;
        const x2 = shape.endPoint.x;
        const y2 = shape.endPoint.y;
        const p1 = { x: (x1 + x2) / 2, y: y1 };
        const p2 = { x: x1, y: y2 };
        const p3 = { x: x2, y: y2 };
        const d1 = getDistanceToSegment({ x: lx, y: ly }, p1, p2);
        const d2 = getDistanceToSegment({ x: lx, y: ly }, p2, p3);
        const d3 = getDistanceToSegment({ x: lx, y: ly }, p3, p1);
        const dist = Math.min(d1, d2, d3);
        if (dist < (shape.size / 2) + tolerance) {
          hitIndex = s;
          break;
        }
      } else if (shape.type === 'polygon' && shape.startPoint && shape.endPoint) {
        const cx_p = shape.startPoint.x;
        const cy_p = shape.startPoint.y;
        const r = Math.hypot(shape.endPoint.x - cx_p, shape.endPoint.y - cy_p);
        const sides = shape.sides || 5;
        const pts = [];
        for (let i = 0; i < sides; i++) {
          const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
          pts.push({ x: cx_p + r * Math.cos(angle), y: cy_p + r * Math.sin(angle) });
        }
        for (let i = 0; i < sides; i++) {
          const p1 = pts[i];
          const p2 = pts[(i + 1) % sides];
          const dist = getDistanceToSegment({ x: lx, y: ly }, p1, p2);
          if (dist < (shape.size / 2) + tolerance) {
            hitIndex = s;
            break;
          }
        }
      } else if (shape.type === 'curve' && shape.startPoint && shape.endPoint) {
        const dx = shape.endPoint.x - shape.startPoint.x;
        const dy = shape.endPoint.y - shape.startPoint.y;
        const midX = (shape.startPoint.x + shape.endPoint.x) / 2;
        const midY = (shape.startPoint.y + shape.endPoint.y) / 2;
        const length = Math.hypot(dx, dy);
        const offset = length * 0.25;
        const cx_c = midX - dy * (offset / (length || 1));
        const cy_c = midY + dx * (offset / (length || 1));
        
        const d1 = getDistanceToSegment({ x: lx, y: ly }, shape.startPoint, { x: cx_c, y: cy_c });
        const d2 = getDistanceToSegment({ x: lx, y: ly }, { x: cx_c, y: cy_c }, shape.endPoint);
        const dist = Math.min(d1, d2);
        if (dist < (shape.size / 2) + tolerance) {
          hitIndex = s;
          break;
        }
      }
      if (hitIndex !== -1) break;
    }

    if (hitIndex !== -1) {
      activeTab.shapes.splice(hitIndex, 1);
      saveState();
      redrawCanvas();
    }
  }

  /**
   * Draws a single shape object on the canvas (pencil stroke or geometry shape)
   */
  function drawShape(shape, targetCtx = ctx) {
    targetCtx.save();
    
    // Apply matrix transformation around the shape's center
    const cx = shape.cx !== undefined ? shape.cx : 0;
    const cy = shape.cy !== undefined ? shape.cy : 0;
    const tx = shape.tx !== undefined ? shape.tx : 0;
    const ty = shape.ty !== undefined ? shape.ty : 0;
    const scaleX = shape.scaleX !== undefined ? shape.scaleX : 1;
    const scaleY = shape.scaleY !== undefined ? shape.scaleY : 1;
    const rotation = shape.rotation !== undefined ? shape.rotation : 0;

    targetCtx.translate(cx + tx, cy + ty);
    if (rotation !== 0) {
      targetCtx.rotate(rotation);
    }
    if (scaleX !== 1 || scaleY !== 1) {
      targetCtx.scale(scaleX, scaleY);
    }
    targetCtx.translate(-cx, -cy);

    if (shape.type === 'eraser-area') {
      targetCtx.globalCompositeOperation = 'destination-out';
      targetCtx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.strokeStyle = shape.color;
    }
    targetCtx.lineWidth = shape.size;
    
    if ((shape.type === 'pencil' || shape.type === 'eraser-area') && shape.points.length > 0) {
      targetCtx.beginPath();
      if (shape.points.length === 1) {
        targetCtx.arc(shape.points[0].x, shape.points[0].y, shape.size / 2, 0, Math.PI * 2);
        if (shape.type === 'eraser-area') {
          targetCtx.fillStyle = 'rgba(0,0,0,1)';
        } else {
          targetCtx.fillStyle = shape.color;
        }
        targetCtx.fill();
      } else {
        targetCtx.moveTo(shape.points[0].x, shape.points[0].y);
        let i = 1;
        for (i = 1; i < shape.points.length - 1; i++) {
          const xc = (shape.points[i].x + shape.points[i + 1].x) / 2;
          const yc = (shape.points[i].y + shape.points[i + 1].y) / 2;
          targetCtx.quadraticCurveTo(shape.points[i].x, shape.points[i].y, xc, yc);
        }
        targetCtx.lineTo(shape.points[i].x, shape.points[i].y);
        targetCtx.stroke();
      }
    } else if (shape.type === 'line' && shape.startPoint && shape.endPoint) {
      targetCtx.beginPath();
      targetCtx.moveTo(shape.startPoint.x, shape.startPoint.y);
      targetCtx.lineTo(shape.endPoint.x, shape.endPoint.y);
      targetCtx.stroke();
    } else if (shape.type === 'rectangle' && shape.startPoint && shape.endPoint) {
      targetCtx.beginPath();
      const w = shape.endPoint.x - shape.startPoint.x;
      const h = shape.endPoint.y - shape.startPoint.y;
      targetCtx.rect(shape.startPoint.x, shape.startPoint.y, w, h);
      targetCtx.stroke();
    } else if (shape.type === 'circle' && shape.startPoint && shape.endPoint) {
      targetCtx.beginPath();
      const r = Math.hypot(shape.endPoint.x - shape.startPoint.x, shape.endPoint.y - shape.startPoint.y);
      targetCtx.arc(shape.startPoint.x, shape.startPoint.y, r, 0, Math.PI * 2);
      targetCtx.stroke();
    } else if (shape.type === 'triangle' && shape.startPoint && shape.endPoint) {
      targetCtx.beginPath();
      targetCtx.moveTo((shape.startPoint.x + shape.endPoint.x) / 2, shape.startPoint.y);
      targetCtx.lineTo(shape.startPoint.x, shape.endPoint.y);
      targetCtx.lineTo(shape.endPoint.x, shape.endPoint.y);
      targetCtx.closePath();
      targetCtx.stroke();
    } else if (shape.type === 'curve' && shape.startPoint && shape.endPoint) {
      targetCtx.beginPath();
      targetCtx.moveTo(shape.startPoint.x, shape.startPoint.y);
      const dx = shape.endPoint.x - shape.startPoint.x;
      const dy = shape.endPoint.y - shape.startPoint.y;
      const midX = (shape.startPoint.x + shape.endPoint.x) / 2;
      const midY = (shape.startPoint.y + shape.endPoint.y) / 2;
      const length = Math.hypot(dx, dy);
      const offset = length * 0.25;
      const cx = midX - dy * (offset / (length || 1));
      const cy = midY + dx * (offset / (length || 1));
      targetCtx.quadraticCurveTo(cx, cy, shape.endPoint.x, shape.endPoint.y);
      targetCtx.stroke();
    } else if (shape.type === 'polygon' && shape.startPoint && shape.endPoint) {
      const cx = shape.startPoint.x;
      const cy = shape.startPoint.y;
      const r = Math.hypot(shape.endPoint.x - cx, shape.endPoint.y - cy);
      const sides = shape.sides || 5;
      targetCtx.beginPath();
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        if (i === 0) {
          targetCtx.moveTo(x, y);
        } else {
          targetCtx.lineTo(x, y);
        }
      }
      targetCtx.closePath();
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  /**
   * Clears context and redraws all shapes + the active stroke
   */
  function redrawCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab) return;

    ctx.save();
    ctx.translate(panX, panY);

    activeTab.shapes.forEach(shape => {
      drawShape(shape);
    });

    if (activeStroke) {
      drawShape(activeStroke);
    }

    ctx.restore();

    if (selectedShape) {
      drawSelectionBox(selectedShape);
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
      x: clientX - rect.left - panX,
      y: clientY - rect.top - panY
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
        if (e.target !== closeBtn && (titleSpan.contentEditable !== 'true' || !titleSpan.contains(e.target))) {
          switchTab(tab.id);
        }
      });
      
      tabsList.appendChild(tabItem);
    });
  }

  function switchTab(newTabId) {
    if (activeTabId === newTabId) return;
    
    // Save current active tab state
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) {
      activeTab.undoStack = [...undoStack];
      activeTab.currentBg = currentBg;
      activeTab.panX = panX;
      activeTab.panY = panY;
    }
    
    // Swap active ID
    activeTabId = newTabId;
    const nextTab = tabs.find(t => t.id === activeTabId);
    
    if (nextTab) {
      currentBg = nextTab.currentBg;
      panX = nextTab.panX || 0;
      panY = nextTab.panY || 0;
      updateCanvasStyle();
      
      // Restore shapes and undoStack
      undoStack = [...nextTab.undoStack];
      btnUndo.disabled = undoStack.length <= 1;
      
      redrawCanvas();
    }
    
    renderTabs();
  }

  function addTab() {
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab) {
      activeTab.undoStack = [...undoStack];
      activeTab.currentBg = currentBg;
      activeTab.panX = panX;
      activeTab.panY = panY;
    }

    const newId = Date.now().toString();
    const tabName = `Board ${tabs.length + 1}`;
    const newTab = createTabObject(newId, tabName, 'green');
    
    tabs.push(newTab);
    activeTabId = newId;
    
    currentBg = 'green';
    panX = 0;
    panY = 0;
    updateCanvasStyle();
    
    undoStack = [];
    saveState();
    
    redrawCanvas();
    renderTabs();
    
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
    
    if (activeTabId === tabIdToDelete) {
      const fallbackIdx = Math.max(0, targetIdx - 1);
      const fallbackTab = tabs[fallbackIdx];
      
      activeTabId = fallbackTab.id;
      currentBg = fallbackTab.currentBg;
      panX = fallbackTab.panX || 0;
      panY = fallbackTab.panY || 0;
      updateCanvasStyle();
      
      undoStack = [...fallbackTab.undoStack];
      btnUndo.disabled = undoStack.length <= 1;
      
      redrawCanvas();
    }
    
    renderTabs();
  }

  // ==========================================================================
  // Event Listeners: Drawing (Mouse & Touch)
  // ==========================================================================

  function startDrawing(e) {
    if (e.target.closest('.tabs-bar') || e.target.closest('.toolbar-container')) return;
    
    // Check for middle mouse button (button 1) to drag the entire canvas
    if (e.button === 1) {
      e.preventDefault();
      isPanning = true;
      panStartX = e.clientX;
      panStartY = e.clientY;
      initialPanX = panX;
      initialPanY = panY;
      updateCanvasStyle();
      return;
    }
    
    // Only allow drawing with left mouse click (button 0) or touch
    if (e.button !== undefined && e.button !== 0) return;
    
    const coords = getCoordinates(e);

    // If select tool is active, handle selection and handles dragging
    if (currentTool === 'select') {
      const handleSize = 8;
      
      // Calculate handles screen positions if a shape is selected
      if (selectedShape) {
        const bounds = getShapeBounds(selectedShape);
        const localHandles = {
          tl: { x: bounds.minX, y: bounds.minY },
          tr: { x: bounds.maxX, y: bounds.minY },
          br: { x: bounds.maxX, y: bounds.maxY },
          bl: { x: bounds.minX, y: bounds.maxY },
          tm: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY },
          bm: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.maxY },
          lm: { x: bounds.minX, y: (bounds.minY + bounds.maxY) / 2 },
          rm: { x: bounds.maxX, y: (bounds.minY + bounds.maxY) / 2 },
          rot: { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY - 24 }
        };
        
        const screenHandles = {};
        for (const key in localHandles) {
          screenHandles[key] = localToScreen(localHandles[key].x, localHandles[key].y, selectedShape);
        }
        
        // Check handle hits
        let clickedHandle = null;
        for (const key in screenHandles) {
          const dist = Math.hypot(coords.x - screenHandles[key].x, coords.y - screenHandles[key].y);
          if (dist < handleSize) {
            clickedHandle = key;
            break;
          }
        }
        
        if (clickedHandle) {
          activeHandle = clickedHandle;
          dragStartMouse = { x: coords.x, y: coords.y };
          dragStartShapeData = JSON.parse(JSON.stringify(selectedShape));
          isDrawing = true;
          return;
        }
        
        // Check translation hit inside shape
        const localClick = getLocalCoordinates(coords.x, coords.y, selectedShape);
        if (localClick.x >= bounds.minX - 10 && localClick.x <= bounds.maxX + 10 &&
            localClick.y >= bounds.minY - 10 && localClick.y <= bounds.maxY + 10) {
          activeHandle = 'move';
          dragStartMouse = { x: coords.x, y: coords.y };
          dragStartShapeData = JSON.parse(JSON.stringify(selectedShape));
          isDrawing = true;
          return;
        }
      }
      
      // Search for any shape to select
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        const tolerance = 15;
        let foundShape = null;
        for (let i = activeTab.shapes.length - 1; i >= 0; i--) {
          const shape = activeTab.shapes[i];
          const localCoords = getLocalCoordinates(coords.x, coords.y, shape);
          let hit = false;
          
          if (shape.type === 'pencil' || shape.type === 'eraser-area') {
            for (let p = 0; p < shape.points.length; p++) {
              const dist = Math.hypot(localCoords.x - shape.points[p].x, localCoords.y - shape.points[p].y);
              if (dist < tolerance + shape.size / 2) {
                hit = true;
                break;
              }
            }
          } else if (['line', 'rectangle', 'circle', 'triangle', 'curve', 'polygon'].includes(shape.type)) {
            const bounds = getShapeBounds(shape);
            if (localCoords.x >= bounds.minX - tolerance && localCoords.x <= bounds.maxX + tolerance &&
                localCoords.y >= bounds.minY - tolerance && localCoords.y <= bounds.maxY + tolerance) {
              hit = true;
            }
          }
          
          if (hit) {
            foundShape = shape;
            break;
          }
        }
        
        if (foundShape) {
          selectedShape = foundShape;
          activeHandle = 'move'; // Start moving immediately
          dragStartMouse = { x: coords.x, y: coords.y };
          dragStartShapeData = JSON.parse(JSON.stringify(selectedShape));
          isDrawing = true;
          redrawCanvas();
          return;
        }
      }
      
      // Clicked blank space, deselect
      selectedShape = null;
      activeHandle = null;
      redrawCanvas();
      return;
    }
    
    isDrawing = true;
    lastX = coords.x;
    lastY = coords.y;
    prevMidX = coords.x;
    prevMidY = coords.y;
    
    if (currentTool === 'pencil' || currentTool === 'eraser-area') {
      activeStroke = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        type: currentTool,
        color: currentColor,
        size: currentSize,
        points: [{ x: coords.x, y: coords.y }]
      };
      redrawCanvas();
    } else if (['line', 'rectangle', 'circle', 'triangle', 'curve', 'polygon'].includes(currentTool)) {
      const sidesInput = document.getElementById('polygon-sides');
      const sidesVal = sidesInput ? parseInt(sidesInput.value, 10) || 5 : 5;
      activeStroke = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        type: currentTool,
        color: currentColor,
        size: currentSize,
        startPoint: { x: coords.x, y: coords.y },
        endPoint: { x: coords.x, y: coords.y },
        sides: currentTool === 'polygon' ? sidesVal : undefined
      };
      redrawCanvas();
    } else if (currentTool === 'eraser-shape') {
      eraseAtPoint(coords.x, coords.y);
    }
  }

  function performDrawing(e) {
    if (isPanning) {
      e.preventDefault();
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      panX = initialPanX + dx;
      panY = initialPanY + dy;
      
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        activeTab.panX = panX;
        activeTab.panY = panY;
      }
      redrawCanvas();
      return;
    }
    if (!isDrawing) return;
    e.preventDefault();
    
    const coords = getCoordinates(e);
    
    // Process handle dragging or translation
    if (selectedShape && activeHandle) {
      const dx = coords.x - dragStartMouse.x;
      const dy = coords.y - dragStartMouse.y;
      
      if (activeHandle === 'move') {
        selectedShape.tx = dragStartShapeData.tx + dx;
        selectedShape.ty = dragStartShapeData.ty + dy;
      } else if (activeHandle === 'rot') {
        const cx = selectedShape.cx + dragStartShapeData.tx;
        const cy = selectedShape.cy + dragStartShapeData.ty;
        const startAngle = Math.atan2(dragStartMouse.y - cy, dragStartMouse.x - cx);
        const currentAngle = Math.atan2(coords.y - cy, coords.x - cx);
        selectedShape.rotation = dragStartShapeData.rotation + (currentAngle - startAngle);
      } else {
        // Handle resizing/stretching
        const angle = dragStartShapeData.rotation || 0;
        const cos = Math.cos(-angle);
        const sin = Math.sin(-angle);
        const ldx = dx * cos - dy * sin;
        const ldy = dx * sin + dy * cos;
        
        const bounds = getShapeBounds(selectedShape);
        const w = Math.max(1, bounds.maxX - bounds.minX);
        const h = Math.max(1, bounds.maxY - bounds.minY);
        
        const scaleFactorX = ldx / w;
        const scaleFactorY = ldy / h;
        
        if (activeHandle === 'rm') {
          selectedShape.scaleX = Math.max(0.1, dragStartShapeData.scaleX + scaleFactorX * 2);
        } else if (activeHandle === 'lm') {
          selectedShape.scaleX = Math.max(0.1, dragStartShapeData.scaleX - scaleFactorX * 2);
        } else if (activeHandle === 'bm') {
          selectedShape.scaleY = Math.max(0.1, dragStartShapeData.scaleY + scaleFactorY * 2);
        } else if (activeHandle === 'tm') {
          selectedShape.scaleY = Math.max(0.1, dragStartShapeData.scaleY - scaleFactorY * 2);
        } else if (activeHandle === 'br') {
          const s = Math.max(0.1, 1 + scaleFactorX * 2);
          selectedShape.scaleX = dragStartShapeData.scaleX * s;
          selectedShape.scaleY = dragStartShapeData.scaleY * s;
        } else if (activeHandle === 'tl') {
          const s = Math.max(0.1, 1 - scaleFactorX * 2);
          selectedShape.scaleX = dragStartShapeData.scaleX * s;
          selectedShape.scaleY = dragStartShapeData.scaleY * s;
        } else if (activeHandle === 'tr') {
          const s = Math.max(0.1, 1 + scaleFactorX * 2);
          selectedShape.scaleX = dragStartShapeData.scaleX * s;
          selectedShape.scaleY = dragStartShapeData.scaleY * s;
        } else if (activeHandle === 'bl') {
          const s = Math.max(0.1, 1 - scaleFactorX * 2);
          selectedShape.scaleX = dragStartShapeData.scaleX * s;
          selectedShape.scaleY = dragStartShapeData.scaleY * s;
        }
      }
      redrawCanvas();
      return;
    }
    
    if ((currentTool === 'pencil' || currentTool === 'eraser-area') && activeStroke) {
      activeStroke.points.push({ x: coords.x, y: coords.y });
      redrawCanvas();
      
      // Update intermediate midpoints
      const midX = (lastX + coords.x) / 2;
      const midY = (lastY + coords.y) / 2;
      prevMidX = midX;
      prevMidY = midY;
      lastX = coords.x;
      lastY = coords.y;
    } else if (['line', 'rectangle', 'circle', 'triangle', 'curve', 'polygon'].includes(currentTool) && activeStroke) {
      activeStroke.endPoint = { x: coords.x, y: coords.y };
      redrawCanvas();
    } else if (currentTool === 'eraser-shape') {
      eraseAtPoint(coords.x, coords.y);
    }
  }

  function stopDrawing() {
    if (isPanning) {
      isPanning = false;
      updateCanvasStyle();
      return;
    }
    if (isDrawing) {
      isDrawing = false;
      if (activeHandle) {
        activeHandle = null;
        saveState();
        redrawCanvas();
        return;
      }
      if (activeStroke) {
        const activeTab = tabs.find(t => t.id === activeTabId);
        if (activeTab) {
          // Compute center for matrix transformation
          const bounds = getShapeBounds(activeStroke);
          activeStroke.cx = (bounds.minX + bounds.maxX) / 2;
          activeStroke.cy = (bounds.minY + bounds.maxY) / 2;
          activeStroke.tx = 0;
          activeStroke.ty = 0;
          activeStroke.scaleX = 1;
          activeStroke.scaleY = 1;
          activeStroke.rotation = 0;
          
          activeTab.shapes.push(activeStroke);
        }
        activeStroke = null;
        saveState();
        redrawCanvas();
      }
    }
  }

  // Mouse Handlers
  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', performDrawing);
  window.addEventListener('mouseup', stopDrawing);

  // Double-click to select shape handler
  canvas.addEventListener('dblclick', (e) => {
    if (currentTool === 'eraser-area' || currentTool === 'eraser-shape') return;
    
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab) return;
    
    // Clean up accidental clicks (pencil paths with <= 2 points) from the double-click sequence
    for (let k = 0; k < 2; k++) {
      if (activeTab.shapes.length === 0) break;
      const lastShape = activeTab.shapes[activeTab.shapes.length - 1];
      if (lastShape.type === 'pencil' && lastShape.points && lastShape.points.length <= 2) {
        activeTab.shapes.pop();
        if (undoStack.length > 1) undoStack.pop();
      }
    }

    const coords = getCoordinates(e);
    const tolerance = 15;
    let foundShape = null;
    
    // Traverse shapes from top to bottom (newest first)
    for (let i = activeTab.shapes.length - 1; i >= 0; i--) {
      const shape = activeTab.shapes[i];
      const localCoords = getLocalCoordinates(coords.x, coords.y, shape);
      let hit = false;
      
      if (shape.type === 'pencil' || shape.type === 'eraser-area') {
        for (let p = 0; p < shape.points.length; p++) {
          const dist = Math.hypot(localCoords.x - shape.points[p].x, localCoords.y - shape.points[p].y);
          if (dist < tolerance + shape.size / 2) {
            hit = true;
            break;
          }
        }
      } else if (['line', 'rectangle', 'circle', 'triangle', 'curve', 'polygon'].includes(shape.type)) {
        const bounds = getShapeBounds(shape);
        if (localCoords.x >= bounds.minX - tolerance && localCoords.x <= bounds.maxX + tolerance &&
            localCoords.y >= bounds.minY - tolerance && localCoords.y <= bounds.maxY + tolerance) {
          hit = true;
        }
      }
      
      if (hit) {
        foundShape = shape;
        break;
      }
    }
    
    if (foundShape) {
      selectedShape = foundShape;
      currentTool = 'select';
      
      if (toolSelect) toolSelect.classList.add('active');
      toolPencil.classList.remove('active');
      toolEraserArea.classList.remove('active');
      toolEraserShape.classList.remove('active');
      shapeSelectBtns.forEach(b => b.classList.remove('active'));
      
      updateCanvasStyle();
      redrawCanvas();
    }
  });

  // Touch Handlers
  canvas.addEventListener('touchstart', startDrawing);
  canvas.addEventListener('touchmove', performDrawing, { passive: false });
  window.addEventListener('touchend', stopDrawing);

  // ==========================================================================
  // Event Listeners: Tools & Controls
  // ==========================================================================

  function updateSidesVisibility() {
    const wrapper = document.getElementById('polygon-sides-wrapper');
    if (wrapper) {
      wrapper.style.display = currentTool === 'polygon' ? 'flex' : 'none';
    }
  }

  if (toolSelect) {
    toolSelect.addEventListener('click', () => {
      currentTool = 'select';
      toolSelect.classList.add('active');
      toolPencil.classList.remove('active');
      toolEraserArea.classList.remove('active');
      toolEraserShape.classList.remove('active');
      shapeSelectBtns.forEach(b => b.classList.remove('active'));
      if (shapesDropdownTrigger) {
        shapesDropdownTrigger.querySelector('.shape-icon-preview').textContent = '📐';
        shapesDropdownTrigger.querySelector('span:not(.shape-icon-preview)').textContent = 'Shapes';
      }
      updateCanvasStyle();
      updateBrushSizePreview();
      updateSidesVisibility();
    });
  }

  toolPencil.addEventListener('click', () => {
    selectedShape = null;
    activeHandle = null;
    currentTool = 'pencil';
    toolPencil.classList.add('active');
    if (toolSelect) toolSelect.classList.remove('active');
    toolEraserArea.classList.remove('active');
    toolEraserShape.classList.remove('active');
    shapeSelectBtns.forEach(b => b.classList.remove('active'));
    if (shapesDropdownTrigger) {
      shapesDropdownTrigger.querySelector('.shape-icon-preview').textContent = '📐';
      shapesDropdownTrigger.querySelector('span:not(.shape-icon-preview)').textContent = 'Shapes';
    }
    updateCanvasStyle();
    updateBrushSizePreview();
    updateSidesVisibility();
    redrawCanvas();
  });

  toolEraserArea.addEventListener('click', () => {
    selectedShape = null;
    activeHandle = null;
    currentTool = 'eraser-area';
    toolEraserArea.classList.add('active');
    if (toolSelect) toolSelect.classList.remove('active');
    toolEraserShape.classList.remove('active');
    toolPencil.classList.remove('active');
    shapeSelectBtns.forEach(b => b.classList.remove('active'));
    if (shapesDropdownTrigger) {
      shapesDropdownTrigger.querySelector('.shape-icon-preview').textContent = '📐';
      shapesDropdownTrigger.querySelector('span:not(.shape-icon-preview)').textContent = 'Shapes';
    }
    updateCanvasStyle();
    updateBrushSizePreview();
    updateSidesVisibility();
    redrawCanvas();
  });

  toolEraserShape.addEventListener('click', () => {
    selectedShape = null;
    activeHandle = null;
    currentTool = 'eraser-shape';
    toolEraserShape.classList.add('active');
    if (toolSelect) toolSelect.classList.remove('active');
    toolEraserArea.classList.remove('active');
    toolPencil.classList.remove('active');
    shapeSelectBtns.forEach(b => b.classList.remove('active'));
    if (shapesDropdownTrigger) {
      shapesDropdownTrigger.querySelector('.shape-icon-preview').textContent = '📐';
      shapesDropdownTrigger.querySelector('span:not(.shape-icon-preview)').textContent = 'Shapes';
    }
    updateCanvasStyle();
    updateBrushSizePreview();
    updateSidesVisibility();
    redrawCanvas();
  });

  shapeSelectBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedShape = null;
      activeHandle = null;
      currentTool = btn.dataset.shape;
      
      toolPencil.classList.remove('active');
      if (toolSelect) toolSelect.classList.remove('active');
      toolEraserArea.classList.remove('active');
      toolEraserShape.classList.remove('active');
      shapeSelectBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      if (shapesDropdownTrigger) {
        const svgHtml = btn.querySelector('svg').outerHTML;
        shapesDropdownTrigger.querySelector('.shape-icon-preview').innerHTML = svgHtml;
        shapesDropdownTrigger.querySelector('span:not(.shape-icon-preview)').textContent = btn.querySelector('span').textContent;
      }
      
      updateCanvasStyle();
      updateBrushSizePreview();
      updateSidesVisibility();
      redrawCanvas();
    });
  });

  colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      if (currentTool === 'eraser-area' || currentTool === 'eraser-shape' || currentTool === 'select') {
        selectedShape = null;
        activeHandle = null;
        currentTool = 'pencil';
        toolPencil.classList.add('active');
        if (toolSelect) toolSelect.classList.remove('active');
        toolEraserArea.classList.remove('active');
        toolEraserShape.classList.remove('active');
      }
      
      colorSwatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      
      currentColor = swatch.getAttribute('data-color');
      colorPicker.value = currentColor;
      colorPreview.style.backgroundColor = currentColor;
      if (colorPreviewCustom) colorPreviewCustom.style.backgroundColor = currentColor;
      
      updateCanvasStyle();
      updateBrushSizePreview();
      updateSidesVisibility();
      redrawCanvas();
    });
  });

  colorPicker.addEventListener('input', (e) => {
    if (currentTool === 'eraser-area' || currentTool === 'eraser-shape' || currentTool === 'select') {
      selectedShape = null;
      activeHandle = null;
      currentTool = 'pencil';
      toolPencil.classList.add('active');
      if (toolSelect) toolSelect.classList.remove('active');
      toolEraserArea.classList.remove('active');
      toolEraserShape.classList.remove('active');
    }
    colorSwatches.forEach(s => s.classList.remove('active'));
    
    currentColor = e.target.value;
    colorPreview.style.backgroundColor = currentColor;
    if (colorPreviewCustom) colorPreviewCustom.style.backgroundColor = currentColor;
    
    updateCanvasStyle();
    updateBrushSizePreview();
    updateSidesVisibility();
    redrawCanvas();
  });

  brushSizeSlider.addEventListener('input', (e) => {
    currentSize = parseInt(e.target.value, 10);
    updateBrushSizePreview();
  });

  themeSelectBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const selectedTheme = btn.dataset.theme;
      currentBg = selectedTheme;
      
      // Smart color swap for visibility
      const isDarkBg = ['green', 'dark'].includes(currentBg);
      const isLightColor = ['#ffffff', '#eab308'].includes(currentColor.toLowerCase());
      
      if (isDarkBg && !isLightColor) {
        // Switch to white if drawing on dark board with a dark color
        currentColor = '#ffffff';
        colorPicker.value = '#ffffff';
        colorPreview.style.backgroundColor = '#ffffff';
        if (colorPreviewCustom) colorPreviewCustom.style.backgroundColor = '#ffffff';
        
        // Update active swatch
        colorSwatches.forEach(swatch => {
          if (swatch.dataset.color === '#ffffff') swatch.classList.add('active');
          else swatch.classList.remove('active');
        });
      } else if (!isDarkBg && isLightColor) {
        // Switch to slate if drawing on white board with a light color
        currentColor = '#1e293b';
        colorPicker.value = '#1e293b';
        colorPreview.style.backgroundColor = '#1e293b';
        if (colorPreviewCustom) colorPreviewCustom.style.backgroundColor = '#1e293b';
        
        // Update active swatch
        colorSwatches.forEach(swatch => {
          if (swatch.dataset.color === '#1e293b') swatch.classList.add('active');
          else swatch.classList.remove('active');
        });
      }
      
      updateCanvasStyle();
      updateBrushSizePreview();
      
      // Persist theme choice to active tab
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) activeTab.currentBg = selectedTheme;
      
      redrawCanvas();
    });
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
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        activeTab.shapes = [];
      }
      saveState();
      redrawCanvas();
    }
  });

  /**
   * Generates an offscreen canvas rendering all shapes for a given tab,
   * sized to fit drawings or a minimum of 1920x1080px, with contents centered.
   */
  function generateBoardCanvas(tab) {
    // Helper to get bounds of a single shape
    function getShapeBounds(shape) {
      let minX = Infinity, minY = Infinity;
      let maxX = -Infinity, maxY = -Infinity;
      const halfSize = shape.size / 2;

      if (shape.type === 'pencil' && shape.points && shape.points.length > 0) {
        shape.points.forEach(p => {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });
      } else if (['line', 'rectangle', 'triangle'].includes(shape.type) && shape.startPoint && shape.endPoint) {
        const xs = [shape.startPoint.x, shape.endPoint.x];
        const ys = [shape.startPoint.y, shape.endPoint.y];
        minX = Math.min(...xs);
        maxX = Math.max(...xs);
        minY = Math.min(...ys);
        maxY = Math.max(...ys);
      } else if (shape.type === 'circle' && shape.startPoint && shape.endPoint) {
        const r = Math.hypot(shape.endPoint.x - shape.startPoint.x, shape.endPoint.y - shape.startPoint.y);
        minX = shape.startPoint.x - r;
        maxX = shape.startPoint.x + r;
        minY = shape.startPoint.y - r;
        maxY = shape.startPoint.y + r;
      } else if (shape.type === 'polygon' && shape.startPoint && shape.endPoint) {
        const cx = shape.startPoint.x;
        const cy = shape.startPoint.y;
        const r = Math.hypot(shape.endPoint.x - cx, shape.endPoint.y - cy);
        minX = cx - r;
        maxX = cx + r;
        minY = cy - r;
        maxY = cy + r;
      } else if (shape.type === 'curve' && shape.startPoint && shape.endPoint) {
        const dx = shape.endPoint.x - shape.startPoint.x;
        const dy = shape.endPoint.y - shape.startPoint.y;
        const midX = (shape.startPoint.x + shape.endPoint.x) / 2;
        const midY = (shape.startPoint.y + shape.endPoint.y) / 2;
        const length = Math.hypot(dx, dy);
        const offset = length * 0.25;
        const cx = midX - dy * (offset / (length || 1));
        const cy = midY + dx * (offset / (length || 1));
        
        const xs = [shape.startPoint.x, shape.endPoint.x, cx];
        const ys = [shape.startPoint.y, shape.endPoint.y, cy];
        minX = Math.min(...xs);
        maxX = Math.max(...xs);
        minY = Math.min(...ys);
        maxY = Math.max(...ys);
      }

      return {
        minX: minX - halfSize,
        maxX: maxX + halfSize,
        minY: minY - halfSize,
        maxY: maxY + halfSize
      };
    }

    // Compute bounding box of all shapes
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    tab.shapes.forEach(shape => {
      const bounds = getShapeBounds(shape);
      if (bounds.minX < minX) minX = bounds.minX;
      if (bounds.maxX > maxX) maxX = bounds.maxX;
      if (bounds.minY < minY) minY = bounds.minY;
      if (bounds.maxY > maxY) maxY = bounds.maxY;
    });

    const padding = 40; // Add padding around the exported drawing area
    
    // Default to viewport bounds if no shapes drawn
    if (tab.shapes.length === 0 || minX === Infinity) {
      const container = canvas.parentElement;
      const width = container.clientWidth;
      const height = container.clientHeight;
      minX = -(tab.panX || 0);
      minY = -(tab.panY || 0);
      maxX = -(tab.panX || 0) + width;
      maxY = -(tab.panY || 0) + height;
    } else {
      minX -= padding;
      minY -= padding;
      maxX += padding;
      maxY += padding;
    }

    const drawWidth = maxX - minX;
    const drawHeight = maxY - minY;

    // Enforce minimum size of 1920x1080px
    const exportWidth = Math.max(1920, drawWidth);
    const exportHeight = Math.max(1080, drawHeight);

    // Compute centering offset if drawing is smaller than export size
    const offsetX = (exportWidth - drawWidth) / 2;
    const offsetY = (exportHeight - drawHeight) / 2;

    const translateX = offsetX - minX;
    const translateY = offsetY - minY;

    const exportCanvas = document.createElement('canvas');
    const dpr = 1.5; // High resolution rendering
    exportCanvas.width = exportWidth * dpr;
    exportCanvas.height = exportHeight * dpr;
    const exportCtx = exportCanvas.getContext('2d');
    exportCtx.scale(dpr, dpr);
    exportCtx.lineCap = 'round';
    exportCtx.lineJoin = 'round';

    let bgFill = '#ffffff';
    const bg = tab.currentBg || 'green';
    if (bg === 'gray') bgFill = '#f1f5f9';
    else if (bg === 'green') bgFill = '#0d3822';
    else if (bg === 'dark') bgFill = '#121824';
    
    exportCtx.fillStyle = bgFill;
    exportCtx.fillRect(0, 0, exportWidth, exportHeight);

    // Render all shapes centered in the export area
    exportCtx.save();
    exportCtx.translate(translateX, translateY);
    tab.shapes.forEach(shape => {
      drawShape(shape, exportCtx);
    });
    exportCtx.restore();

    return {
      canvas: exportCanvas,
      width: exportWidth,
      height: exportHeight
    };
  }

  // PNG Download Event Trigger
  btnDownload.addEventListener('click', () => {
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab) return;

    const { canvas: exportCanvas } = generateBoardCanvas(activeTab);
    const filename = activeTab ? `${activeTab.name.toLowerCase().replace(/\s+/g, '-')}.png` : 'drawing-pad.png';

    const link = document.createElement('a');
    link.download = filename;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  });

  // PDF Download Event Trigger and Dialog UI Binding
  const btnDownloadPdf = document.getElementById('btn-download-pdf');
  const pdfModal = document.getElementById('pdf-modal');
  const btnPdfCurrent = document.getElementById('btn-pdf-current');
  const btnPdfAll = document.getElementById('btn-pdf-all');
  const btnPdfCancel = document.getElementById('btn-pdf-cancel');

  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener('click', () => {
      if (pdfModal) pdfModal.style.display = 'flex';
    });
  }

  if (btnPdfCancel) {
    btnPdfCancel.addEventListener('click', () => {
      if (pdfModal) pdfModal.style.display = 'none';
    });
  }

  // Close modal when clicking outside card
  if (pdfModal) {
    pdfModal.addEventListener('click', (e) => {
      if (e.target === pdfModal) {
        pdfModal.style.display = 'none';
      }
    });
  }

  function exportPDF(allBoards) {
    if (pdfModal) pdfModal.style.display = 'none';
    
    const { jsPDF } = window.jspdf;
    let boardsToExport = [];

    if (allBoards) {
      // Save current active tab settings to state first to ensure latest edits are compiled
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) {
        activeTab.undoStack = [...undoStack];
        activeTab.currentBg = currentBg;
        activeTab.panX = panX;
        activeTab.panY = panY;
      }
      boardsToExport = [...tabs];
    } else {
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) boardsToExport = [activeTab];
    }

    if (boardsToExport.length === 0) return;

    let doc = null;

    boardsToExport.forEach((tab, index) => {
      const { canvas: exportCanvas, width, height } = generateBoardCanvas(tab);
      const imgData = exportCanvas.toDataURL('image/png');
      const orientation = width >= height ? 'landscape' : 'portrait';

      if (index === 0) {
        doc = new jsPDF({
          orientation: orientation,
          unit: 'px',
          format: [width, height]
        });
      } else {
        doc.addPage([width, height], orientation);
      }

      // Add high resolution image
      doc.addImage(imgData, 'PNG', 0, 0, width, height);
    });

    if (doc) {
      const filename = allBoards ? 'all-whiteboards.pdf' : `${boardsToExport[0].name.toLowerCase().replace(/\s+/g, '-')}.pdf`;
      doc.save(filename);
    }
  }

  if (btnPdfCurrent) {
    btnPdfCurrent.addEventListener('click', () => exportPDF(false));
  }

  if (btnPdfAll) {
    btnPdfAll.addEventListener('click', () => exportPDF(true));
  }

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
