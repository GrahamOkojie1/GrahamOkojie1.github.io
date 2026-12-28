(function (global) {
  'use strict';
  // A small, dependency-free scene and orbit controller for the sales model.
  function mount(container, options) {
    options = options || {}; var THREE = global.THREE; var data = options.data || global.RETAIL;
    if (!container || !THREE || !data || !data.months || !data.category || !data.region) return null;
    var reducedQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reducedMotion = !!(reducedQuery && reducedQuery.matches); var renderer; try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (error) {
      return null;
    }
    var scene = new THREE.Scene(); var camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    var raycaster = new THREE.Raycaster(); var pointer = new THREE.Vector2(); var columnMeshes = []; var labelPlanes = [];
    var textures = []; var rowMaterials = []; var selectedMaterials = []; var slabGeometry; var columnGeometry;
    var edgeGeometry; var edgeMaterial; var savedFallbacks = []; var view = 'category'; var selectedIndex = -1;
    var outline = null; var hoverSelection = false; var destroyed = false; var contextLost = false; var visible = true;
    var frameId = null; var cameraTween = null; var inertiaYaw = 0; var inertiaPitch = 0; var userInteracted = false;
    var yaw = 0.5; var pitch = 0.42; var target = new THREE.Vector3(0.85, 0.72, 0.2); var distance = 14; var heightAnimations = [];
    var pointerDown = null; var colors = {}; var colorObserver = null; var resizeObserver = null;
    var intersectionObserver = null; var resizeFallback = false; var motionListener = null;
    var schemeQuery = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null; var schemeListener = null;
    var dpr = Math.min(global.devicePixelRatio || 1, 2); var months = data.months.slice(0, 12);
    var rowCount = Math.min(4, data.category.length, data.region.length);
    if (months.length !== 12 || rowCount !== 4) {
      renderer.dispose(); return null;
    }
    var maximum = 0;
    ['category', 'region'].forEach(function (name) {
      data[name].slice(0, 4).forEach(function (row) {
        (row.values || []).slice(0, 12).forEach(function (value) {
          maximum = Math.max(maximum, Number(value) || 0);
        });
      });
    });
    maximum = maximum || 1; var maxHeight = 3.1; var heights = { category: [], region: [] };
    ['category', 'region'].forEach(function (name) {
      heights[name] = data[name].slice(0, 4).map(function (row) {
        return months.map(function (_, month) {
          return maxHeight * (Number(row.values[month]) || 0) / maximum;
        });
      });
    });
    var pitchMin = 8 * Math.PI / 180; var pitchMax = 70 * Math.PI / 180; var colPitchX = 0.64; var colPitchZ = 0.83;
    var colWidth = 0.48; var colDepth = 0.56; // Slab edges: extra room on the right for row names and in front for months.
    var bounds = { minX: -4.05, maxX: 5.75, minZ: -1.75, maxZ: 2.25 }; var extrusionDepth = 1.05;
    var fontFamily = global.getComputedStyle(container).fontFamily || 'sans-serif';
    function readColors() {
      var style = global.getComputedStyle(container);
      function read(name, fallback) {
        return (style.getPropertyValue(name) || '').trim() || fallback;
      }
      colors.accent = read('--model-accent', '#d93a1a'); colors.plaster = read('--model-plaster', '#f4f3ef');
      colors.slab = read('--model-slab', '#ffffff'); colors.ink = read('--model-ink', '#14191c');
      fontFamily = style.fontFamily || fontFamily;
    }
    function makeColor(value) {
      return new THREE.Color(value);
    }
    function rowColor(row) {
      if (row === 0) return makeColor(colors.accent); return makeColor(colors.plaster).multiplyScalar(1 - (row - 1) * 0.045);
    }
    function refreshMaterials() {
      readColors(); slabMaterial.color.set(colors.slab);
      for (var r = 0; r < 4; r += 1) {
        var base = rowColor(r); rowMaterials[r].color.copy(base);
        selectedMaterials[r].color.copy(base).lerp(new THREE.Color('#111111'), r === 0 ? 0.18 : 0.14);
      }
      outlineMaterial.color.set(colors.ink); refreshLabels(); requestFrame();
    }
    function makeLabelTexture(text, width, height, fontSize) {
      var canvas = document.createElement('canvas'); var logicalWidth = 512; var logicalHeight = 160;
      canvas.width = Math.round(logicalWidth * dpr); canvas.height = Math.round(logicalHeight * dpr);
      var context = canvas.getContext('2d'); context.scale(dpr, dpr); context.clearRect(0, 0, logicalWidth, logicalHeight);
      context.fillStyle = colors.ink; context.textAlign = 'center'; context.textBaseline = 'middle'; var size = fontSize;
      context.font = '600 ' + size + 'px ' + fontFamily;
      while (context.measureText(text).width > logicalWidth * 0.88 && size > 16) {
        size -= 2; context.font = '600 ' + size + 'px ' + fontFamily;
      }
      context.fillText(text, logicalWidth / 2, logicalHeight / 2 + 1); var texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      textures.push(texture); return texture;
    }
    function replaceLabel(plane, text) {
      var texture = makeLabelTexture(text, 0, 0, plane.userData.fontSize);
      if (plane.material.map) {
        var old = plane.material.map; textures = textures.filter(function (item) { return item !== old; }); old.dispose();
      }
      plane.material.map = texture; plane.material.needsUpdate = true;
    }
    function refreshLabels() {
      labelPlanes.forEach(function (label) {
        var text = label.userData.kind === 'month'
          ? String(months[label.userData.index])
          : data[view][label.userData.index].name;
        replaceLabel(label, text);
      });
    }
    function rowPosition(row) {
      // Row zero sits at the back; row three sits at the front.
      return (row - 1.5) * colPitchZ;
    }
    function makePlaneLabel(text, width, height, x, z, kind, index, rotateAtEnd) {
      var material = new THREE.MeshBasicMaterial({
        map: makeLabelTexture(text, width, height, kind === 'month' ? 108 : 80),
        transparent: true,
        depthWrite: false,
        toneMapped: false
      });
      var plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material); plane.rotation.x = -Math.PI / 2;
      if (rotateAtEnd) plane.rotation.z = Math.PI / 2; plane.position.set(x, 0.004, z); plane.userData.kind = kind;
      plane.userData.index = index; plane.userData.fontSize = kind === 'month' ? 108 : 80; scene.add(plane);
      labelPlanes.push(plane); return plane;
    }
    function createSceneObjects() {
      readColors(); slabGeometry = new THREE.BoxGeometry(bounds.maxX - bounds.minX, 0.16, bounds.maxZ - bounds.minZ);
      slabMaterial = new THREE.MeshStandardMaterial({ color: colors.slab, roughness: 0.94, metalness: 0 });
      var slab = new THREE.Mesh(slabGeometry, slabMaterial); slab.position.set((bounds.minX + bounds.maxX) / 2, -0.08, (bounds.minZ + bounds.maxZ) / 2); slab.receiveShadow = true;
      slab.castShadow = false; scene.add(slab); var shape = new THREE.Shape(); shape.moveTo(-0.5, -0.5);
      shape.lineTo(0.5, -0.5); shape.lineTo(0.5, 0.5); shape.lineTo(-0.5, 0.5); shape.closePath();
      columnGeometry = new THREE.ExtrudeGeometry(shape, {
        depth: 1,
        steps: 1,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.025,
        bevelThickness: 0.025,
        curveSegments: 1
      });
      columnGeometry.translate(0, 0, 0.025); columnGeometry.rotateX(-Math.PI / 2);
      edgeGeometry = new THREE.EdgesGeometry(columnGeometry, 28);
      edgeMaterial = new THREE.LineBasicMaterial({ color: '#14191c', transparent: true, opacity: 0.9 });
      outlineMaterial = edgeMaterial;
      for (var row = 0; row < 4; row += 1) {
        rowMaterials[row] = new THREE.MeshStandardMaterial({ color: rowColor(row), roughness: 0.9, metalness: 0 });
        selectedMaterials[row] = rowMaterials[row].clone();
        selectedMaterials[row].color.copy(rowMaterials[row].color).lerp(new THREE.Color('#111111'), row === 0 ? 0.18 : 0.14);
        for (var month = 0; month < 12; month += 1) {
          var mesh = new THREE.Mesh(columnGeometry, rowMaterials[row]);
          mesh.position.set((month - 5.5) * colPitchX, 0, rowPosition(row));
          mesh.scale.set(colWidth / extrusionDepth, 0, colDepth / extrusionDepth); mesh.castShadow = true;
          mesh.receiveShadow = true; mesh.userData.row = row; mesh.userData.month = month; mesh.userData.height = 0; mesh.visible = false;
          mesh.userData.targetHeight = heights[view][row][month]; scene.add(mesh); columnMeshes.push(mesh);
          heightAnimations.push(null);
        }
      }
      for (var monthIndex = 0; monthIndex < 12; monthIndex += 1) {
        var monthX = (monthIndex - 5.5) * colPitchX;
        makePlaneLabel(String(months[monthIndex]), 1.28, 0.4,
          monthX, 1.88, 'month', monthIndex, false);
      }
      for (var rowIndex = 0; rowIndex < 4; rowIndex += 1) {
        makePlaneLabel(data[view][rowIndex].name, 1.9, 0.594, 4.78, rowPosition(rowIndex), 'row', rowIndex, false);
      }
      var hemisphere = new THREE.HemisphereLight('#ffffff', '#b9c0c3', 1.75); scene.add(hemisphere);
      keyLight = new THREE.DirectionalLight('#fffaf3', 1.95); keyLight.position.set(-5.5, 8.5, 6.5);
      keyLight.target.position.set(0, 0.2, 0); keyLight.castShadow = true; keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -7; keyLight.shadow.camera.right = 7; keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6; keyLight.shadow.camera.near = 0.5; keyLight.shadow.camera.far = 24;
      keyLight.shadow.bias = -0.00035; keyLight.shadow.normalBias = 0.025; keyLight.shadow.radius = 4;
      scene.add(keyLight, keyLight.target);
    }
    var slabMaterial; var outlineMaterial; var keyLight; createSceneObjects(); renderer.setPixelRatio(dpr);
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
    var canvas = renderer.domElement; canvas.style.display = 'block'; canvas.style.width = '100%';
    canvas.style.height = '100%'; canvas.style.touchAction = 'pan-y'; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'Interactive architectural sales model. Drag to rotate; use arrow keys to select a month and row, Q and E to rotate, and Escape to clear selection.');
    Array.prototype.forEach.call(container.querySelectorAll('[data-fallback]'), function (element) {
      savedFallbacks.push({ element: element, display: element.style.display }); element.style.display = 'none';
    });
    container.appendChild(canvas);
    function currentYaw(now) {
      if (userInteracted || reducedMotion) return yaw; return yaw + Math.sin(now / 15000) * (6 * Math.PI / 180);
    }
    // Distance at which every corner of the model fits the frame from one angle.
    function distanceFor(aspect, atYaw, atPitch) {
      var tanY = Math.tan(camera.fov * Math.PI / 360) * 0.95; var tanX = tanY * aspect;
      var sinY = Math.sin(atYaw); var cosY = Math.cos(atYaw); var sinP = Math.sin(atPitch); var cosP = Math.cos(atPitch);
      var need = 0;
      [bounds.minX, bounds.maxX].forEach(function (x) {
        [-0.16, maxHeight].forEach(function (y) {
          [bounds.minZ, bounds.maxZ].forEach(function (z) {
            // The tallest columns stand in the back row, so the front edge only needs half height.
            var top = y > 0 && z > 0 ? maxHeight * 0.5 : y;
            var px = x - target.x; var py = top - target.y; var pz = z - target.z;
            var toward = px * cosP * sinY + py * sinP + pz * cosP * cosY;
            var across = Math.abs(px * cosY - pz * sinY);
            var up = Math.abs(-px * sinY * sinP + py * cosP - pz * cosY * sinP);
            need = Math.max(need, toward + across / tanX, toward + up / tanY);
          });
        });
      });
      return need;
    }
    // Follow the angle, but never move in much closer than the opening view, so turning feels steady.
    function fitDistance(aspect, atYaw, atPitch) {
      return Math.max(distanceFor(aspect, atYaw, atPitch), distanceFor(aspect, overviewYaw(), 0.42) * (aspect < 1.6 ? 0.9 : 0.74));
    }
    function positionCamera(now) {
      var activeYaw = currentYaw(now); distance = fitDistance(camera.aspect, activeYaw, pitch); var cosPitch = Math.cos(pitch); camera.position.set(
        target.x + distance * cosPitch * Math.sin(activeYaw),
        target.y + distance * Math.sin(pitch),
        target.z + distance * cosPitch * Math.cos(activeYaw)
      );
      camera.lookAt(target);
    }
    // Narrow screens open on a more end-on angle, where the long model fits at a larger size.
    function overviewYaw() { return camera.aspect < 1.6 ? 0.85 : 0.5; }
    function resize() {
      if (destroyed) return;
      var nextDpr = Math.min(global.devicePixelRatio || 1, 2); var dprChanged = nextDpr !== dpr; dpr = nextDpr;
      var width = Math.max(1, container.clientWidth);
      var height = Math.max(1, container.clientHeight); renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
      if (dprChanged) refreshLabels();
      camera.aspect = width / height; camera.updateProjectionMatrix();
      if (!userInteracted) yaw = overviewYaw();
      positionCamera(performance.now());
      // Resizing wipes the canvas, so draw at once instead of leaving it blank until the next frame.
      if (!contextLost) renderer.render(scene, camera);
      requestFrame();
    }
    function setColumnHeight(index, height) {
      var mesh = columnMeshes[index]; mesh.userData.height = height; mesh.scale.y = Math.max(height, 0.001) / extrusionDepth;
      mesh.visible = height > 0.01;
    }
    function heightAt(index, now) {
      var animation = heightAnimations[index];
      if (!animation) return columnMeshes[index].userData.height;
      if (now <= animation.start) return animation.from;
      var progress = Math.min(1, (now - animation.start) / animation.duration); var eased = 1 - Math.pow(1 - progress, 3);
      return animation.from + (animation.to - animation.from) * eased;
    }
    function animateToView(name) {
      var now = performance.now(); view = name;
      for (var row = 0; row < 4; row += 1) {
        for (var month = 0; month < 12; month += 1) {
          var index = row * 12 + month; var current = heightAt(index, now); var next = heights[name][row][month];
          columnMeshes[index].userData.targetHeight = next;
          if (reducedMotion) {
            heightAnimations[index] = null; setColumnHeight(index, next);
          } else {
            heightAnimations[index] = { from: current, to: next, start: now, duration: 700 };
          }
        }
      }
      refreshLabels();
      if (selectedIndex >= 0) notifySelection(); requestFrame();
    }
    function setOutline(index) {
      if (outline) {
        outline.parent.remove(outline); outline = null;
      }
      columnMeshes.forEach(function (mesh, i) {
        mesh.material = i === index ? selectedMaterials[mesh.userData.row] : rowMaterials[mesh.userData.row];
      });
      if (index >= 0) {
        outline = new THREE.LineSegments(edgeGeometry, outlineMaterial); outline.renderOrder = 2;
        columnMeshes[index].add(outline);
      }
    }
    function notifySelection() {
      if (selectedIndex < 0 || typeof options.onSelect !== 'function') return; var row = Math.floor(selectedIndex / 12);
      var month = selectedIndex % 12; options.onSelect({
        view: view,
        row: row,
        month: month,
        name: data[view][row].name,
        monthName: months[month],
        value: Number(data[view][row].values[month]) || 0
      });
    }
    function select(row, month, onlyChanged, fromHover) {
      row = Math.max(0, Math.min(3, Math.floor(Number(row) || 0)));
      month = Math.max(0, Math.min(11, Math.floor(Number(month) || 0))); var next = row * 12 + month;
      if (onlyChanged && selectedIndex === next) return; selectedIndex = next; hoverSelection = !!fromHover;
      setOutline(next); notifySelection(); requestFrame();
    }
    function clear() {
      selectedIndex = -1; hoverSelection = false; setOutline(-1);
      if (typeof options.onSelect === 'function') options.onSelect(null); requestFrame();
    }
    function wake(now) {
      if (!userInteracted) yaw = currentYaw(now); userInteracted = true;
    }
    function setCamera(name) {
      var presets = {
        overview: { yaw: overviewYaw(), pitch: 0.42 },
        months: { yaw: 0, pitch: 0.24 },
        rows: { yaw: 1.05, pitch: 0.5 }
      };
      var preset = presets[name];
      if (!preset) return; var now = performance.now(); wake(now); inertiaYaw = inertiaPitch = 0;
      if (reducedMotion) {
        cameraTween = null; yaw = preset.yaw; pitch = preset.pitch;
      } else {
        var delta = preset.yaw - yaw;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        cameraTween = { fromYaw: yaw, toYaw: yaw + delta, fromPitch: pitch, toPitch: preset.pitch, start: now, duration: 700 };
      }
      requestFrame();
    }
    function hitTest(event) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return -1; pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1; raycaster.setFromCamera(pointer, camera);
      var hits = raycaster.intersectObjects(columnMeshes, false);
      if (!hits.length) return -1; var hit = hits[0].object; return hit.userData.row * 12 + hit.userData.month;
    }
    function pointerMove(event) {
      if (!pointerDown) {
        if (event.pointerType === 'mouse') {
          wake(performance.now()); var hovered = hitTest(event);
          if (hovered >= 0) select(Math.floor(hovered / 12), hovered % 12, true, true); else if (hoverSelection) clear();
        }
        return;
      }
      var now = performance.now(); var dx = event.clientX - pointerDown.x; var dy = event.clientY - pointerDown.y;
      var totalX = event.clientX - pointerDown.startX; var totalY = event.clientY - pointerDown.startY;
      var moved = Math.sqrt(totalX * totalX + totalY * totalY);
      pointerDown.moved = Math.max(pointerDown.moved, moved);
      if (event.pointerType === 'touch') {
        if (Math.abs(totalX) > 6 && Math.abs(totalX) > Math.abs(totalY) * 1.1) pointerDown.dragging = true;
      } else if (moved > 2) {
        pointerDown.dragging = true;
      }
      pointerDown.x = event.clientX; pointerDown.y = event.clientY;
      if (!pointerDown.dragging) return; wake(now); cameraTween = null; inertiaYaw = 0;
      if (event.pointerType === 'touch') {
        yaw -= dx * 0.008; inertiaYaw = inertiaYaw * 0.65 - (dx * 0.008 / Math.max(16, now - pointerDown.lastTime)) * 0.12;
      } else {
        yaw -= dx * 0.008; pitch = Math.max(pitchMin, Math.min(pitchMax, pitch + dy * 0.006));
        var elapsed = Math.max(16, now - pointerDown.lastTime);
        inertiaYaw = inertiaYaw * 0.65 - dx * 0.008 / elapsed * 0.12;
        inertiaPitch = inertiaPitch * 0.65 + dy * 0.006 / elapsed * 0.12;
      }
      pointerDown.lastTime = now; requestFrame();
    }
    function pointerStart(event) {
      if (event.button !== undefined && event.button !== 0) return; wake(performance.now()); cameraTween = null;
      inertiaYaw = inertiaPitch = 0; pointerDown = {
        id: event.pointerId,
        pointerType: event.pointerType,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        lastTime: performance.now(),
        moved: 0,
        dragging: false
      };
      canvas.focus({ preventScroll: true });
      if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    }
    function pointerEnd(event, cancelled) {
      if (!pointerDown || event.pointerId !== pointerDown.id) return; var down = pointerDown; pointerDown = null;
      var isTap = down.pointerType === 'touch' ? down.moved < 6 : !down.dragging;
      if (!cancelled && isTap) {
        var hit = hitTest(event);
        if (hit >= 0) select(Math.floor(hit / 12), hit % 12, false, false);
      } else if (down.dragging && !reducedMotion) {
        requestFrame();
      }
      if (canvas.releasePointerCapture && canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    }
    function keyDown(event) {
      var key = event.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'q', 'e', 'escape'].indexOf(key) < 0) return;
      event.preventDefault(); wake(performance.now()); cameraTween = null;
      if (key === 'escape') {
        clear(); return;
      }
      if (key === 'q' || key === 'e') {
        yaw += key === 'q' ? -Math.PI / 12 : Math.PI / 12; requestFrame(); return;
      }
      // The first arrow press starts at the back-left column.
      if (selectedIndex < 0) { select(0, 0, false, false); return; }
      var row = selectedIndex < 0 ? 0 : Math.floor(selectedIndex / 12);
      var month = selectedIndex < 0 ? 0 : selectedIndex % 12;
      if (key === 'arrowleft') month -= 1;
      if (key === 'arrowright') month += 1;
      if (key === 'arrowup') row -= 1;
      if (key === 'arrowdown') row += 1; select(row, month, false, false);
    }
    function update(now) {
      var anyHeight = false;
      for (var i = 0; i < heightAnimations.length; i += 1) {
        var animation = heightAnimations[i];
        if (!animation) continue; var progress = Math.min(1, Math.max(0, (now - animation.start) / animation.duration));
        var eased = 1 - Math.pow(1 - progress, 3);
        setColumnHeight(i, animation.from + (animation.to - animation.from) * eased);
        if (progress >= 1) heightAnimations[i] = null; else anyHeight = true;
      }
      if (cameraTween) {
        var camProgress = Math.min(1, Math.max(0, (now - cameraTween.start) / cameraTween.duration));
        var camEase = 1 - Math.pow(1 - camProgress, 3);
        yaw = cameraTween.fromYaw + (cameraTween.toYaw - cameraTween.fromYaw) * camEase;
        pitch = cameraTween.fromPitch + (cameraTween.toPitch - cameraTween.fromPitch) * camEase;
        if (camProgress >= 1) cameraTween = null;
      }
      if (!reducedMotion && (Math.abs(inertiaYaw) > 0.00004 || Math.abs(inertiaPitch) > 0.00004)) {
        var elapsed = lastFrameTime ? Math.min(40, now - lastFrameTime) : 16; yaw += inertiaYaw * elapsed;
        pitch = Math.max(pitchMin, Math.min(pitchMax, pitch + inertiaPitch * elapsed));
        var damping = Math.pow(0.84, elapsed / 16); inertiaYaw *= damping; inertiaPitch *= damping;
      } else {
        inertiaYaw = inertiaPitch = 0;
      }
      positionCamera(now); lastFrameTime = now;
      return anyHeight || !!cameraTween || Math.abs(inertiaYaw) > 0.00004 || Math.abs(inertiaPitch) > 0.00004 || (!userInteracted && !reducedMotion);
    }
    var lastFrameTime = 0;
    function canRender() {
      return !destroyed && !contextLost && visible && !document.hidden;
    }
    function requestFrame() {
      if (canRender() && frameId === null) frameId = requestAnimationFrame(renderFrame);
    }
    function renderFrame(now) {
      frameId = null;
      if (!canRender()) return; var moving = update(now); renderer.render(scene, camera);
      if (moving) requestFrame();
    }
    function stopFrame() {
      if (frameId !== null) cancelAnimationFrame(frameId); frameId = null;
    }
    function onVisibilityChange() {
      if (document.hidden) stopFrame(); else requestFrame();
    }
    function onIntersection(entries) {
      visible = entries.some(function (entry) { return entry.isIntersecting; });
      if (visible) requestFrame(); else stopFrame();
    }
    function onContextLost(event) {
      event.preventDefault(); contextLost = true; stopFrame();
    }
    function onContextRestored() {
      contextLost = false; resize(); requestFrame();
    }
    function onMotionChange(event) {
      reducedMotion = event.matches;
      if (reducedMotion) {
        yaw = currentYaw(performance.now()); userInteracted = true; cameraTween = null; inertiaYaw = inertiaPitch = 0;
        for (var i = 0; i < heightAnimations.length; i += 1) {
          heightAnimations[i] = null; setColumnHeight(i, columnMeshes[i].userData.targetHeight);
        }
      }
      requestFrame();
    }
    function onColorSchemeChange() {
      refreshMaterials();
    }
    function setView(name) {
      if (name !== 'category' && name !== 'region') return; animateToView(name);
    }
    function destroy() {
      if (destroyed) return; destroyed = true; stopFrame(); canvas.removeEventListener('pointerdown', pointerStart);
      canvas.removeEventListener('pointermove', pointerMove); canvas.removeEventListener('pointerup', pointerEnd);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave); canvas.removeEventListener('keydown', keyDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      if (colorObserver) colorObserver.disconnect();
      if (resizeFallback) global.removeEventListener('resize', resize);
      if (reducedQuery && motionListener) {
        if (reducedQuery.removeEventListener) reducedQuery.removeEventListener('change', motionListener);
        else if (reducedQuery.removeListener) reducedQuery.removeListener(motionListener);
      }
      if (schemeQuery && schemeListener) {
        if (schemeQuery.removeEventListener) schemeQuery.removeEventListener('change', schemeListener);
        else if (schemeQuery.removeListener) schemeQuery.removeListener(schemeListener);
      }
      columnMeshes.forEach(function (mesh) { scene.remove(mesh); }); labelPlanes.forEach(function (plane) {
        scene.remove(plane); plane.geometry.dispose(); plane.material.dispose();
      });
      slabGeometry.dispose(); columnGeometry.dispose(); edgeGeometry.dispose(); edgeMaterial.dispose();
      slabMaterial.dispose(); rowMaterials.forEach(function (material) { material.dispose(); });
      selectedMaterials.forEach(function (material) { material.dispose(); });
      textures.forEach(function (texture) { texture.dispose(); }); renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
      savedFallbacks.forEach(function (entry) { entry.element.style.display = entry.display; });
      scene.clear();
    }
    function onPointerCancel(event) { pointerEnd(event, true); }
    function onPointerLeave() {
      if (hoverSelection && !pointerDown) clear();
    }
    canvas.addEventListener('pointerdown', pointerStart); canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerEnd); canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave); canvas.addEventListener('keydown', keyDown);
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (global.ResizeObserver) {
      resizeObserver = new ResizeObserver(resize); resizeObserver.observe(container);
    } else {
      resizeFallback = true; global.addEventListener('resize', resize);
    }
    if (global.IntersectionObserver) {
      intersectionObserver = new IntersectionObserver(onIntersection); intersectionObserver.observe(container);
    }
    if (global.MutationObserver && document.documentElement) {
      colorObserver = new MutationObserver(function (records) {
        if (records.some(function (record) { return record.attributeName === 'data-theme'; })) refreshMaterials();
      });
      colorObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (reducedQuery) {
      motionListener = onMotionChange;
      if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', motionListener);
      else if (reducedQuery.addListener) reducedQuery.addListener(motionListener);
    }
    if (schemeQuery) {
      schemeListener = onColorSchemeChange;
      if (schemeQuery.addEventListener) schemeQuery.addEventListener('change', schemeListener);
      else if (schemeQuery.addListener) schemeQuery.addListener(schemeListener);
    }
    resize(); var entranceStart = performance.now();
    for (var col = 0; col < columnMeshes.length; col += 1) {
      var monthOffset = col % 12; var finalHeight = heights[view][Math.floor(col / 12)][monthOffset];
      if (reducedMotion) {
        setColumnHeight(col, finalHeight); heightAnimations[col] = null;
      } else {
        columnMeshes[col].userData.targetHeight = finalHeight;
        heightAnimations[col] = { from: 0, to: finalHeight, start: entranceStart + monthOffset * 34, duration: 700 };
      }
    }
    requestFrame();
    // Previews and background tabs can pause animation frames. Finish the entrance anyway,
    // so nobody is left looking at an empty base.
    setTimeout(function () {
      if (destroyed || contextLost || !heightAnimations.some(Boolean)) return;
      heightAnimations.forEach(function (animation, index) {
        if (!animation) return;
        heightAnimations[index] = null; setColumnHeight(index, animation.to);
      });
      renderer.render(scene, camera); requestFrame();
    }, 1600);
    // Labels are drawn once onto textures, so redraw them when the web font arrives.
    if (document.fonts && document.fonts.load) {
      document.fonts.load('600 80px ' + fontFamily).then(function () {
        if (destroyed || contextLost) return;
        refreshLabels(); requestFrame();
      }).catch(function () {});
    }
    return {
      setView: setView,
      setCamera: setCamera,
      select: function (row, month) { select(row, month, false, false); },
      clear: clear,
      destroy: destroy
    };
  }
  global.SalesModel = { mount: mount };
}(window));
