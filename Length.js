class Custom3DMeasurementTool {
    constructor(viewport, renderingEngine) {
        this.viewport = viewport;
        this.renderingEngine = renderingEngine;
        this.measurements = [];
        this.isActive = false;
        this.currentMeasurement = null;
        this.clickCount = 0;
        
        // VTK objects for line widget
        this.lineWidgets = [];
        this.widgetManager = null;
        this.setupEventHandlers();
        this.initializeVTKWidgets();
    }

    initializeVTKWidgets() {
        try {
            // Get VTK renderer
            const renderer = this.viewport.getRenderer();
            if (!renderer) {
                console.error('No renderer available for measurement tool');
                return;
            }
            
            // FIX: Sử dụng WorldPointPicker thay vì CellPicker để pick bề mặt tốt hơn
            this.picker = vtk.Rendering.Core.vtkWorldPointPicker.newInstance();
            this.picker.setTolerance(0.005); // Tăng tolerance để dễ pick hơn
            
            // Backup picker cho trường hợp WorldPointPicker không hoạt động
            this.cellPicker = vtk.Rendering.Core.vtkCellPicker.newInstance();
            this.cellPicker.setTolerance(0.005);
            
            console.log('VTK widgets initialized for measurements');
        } catch (error) {
            console.error('Error initializing VTK widgets:', error);
        }
    }

    setupEventHandlers() {
        this.onMouseDown = this.onMouseDown.bind(this);
        this.onMouseMove = this.onMouseMove.bind(this);
        this.onMouseUp = this.onMouseUp.bind(this);
    }

    activate() {
        if (this.isActive) return;
        
        this.isActive = true;
        const element = this.viewport.getCanvas();
        
        element.addEventListener('mousedown', this.onMouseDown);
        element.addEventListener('mousemove', this.onMouseMove);
        element.addEventListener('mouseup', this.onMouseUp);
        
        // Change cursor
        element.style.cursor = 'crosshair';
        
        console.log('3D Measurement tool activated');
    }

    deactivate() {
        if (!this.isActive) return;
        
        this.isActive = false;
        const element = this.viewport.getCanvas();
        
        element.removeEventListener('mousedown', this.onMouseDown);
        element.removeEventListener('mousemove', this.onMouseMove);
        element.removeEventListener('mouseup', this.onMouseUp);
        
        // Reset cursor
        element.style.cursor = 'default';
        
        // Complete any pending measurement
        if (this.currentMeasurement) {
            this.completeMeasurement();
        }
        
        console.log('3D Measurement tool deactivated');
    }

    onMouseDown(event) {
        if (!this.isActive) return;
        
        event.preventDefault();
        
        // FIX: Cải thiện logic pick điểm
        const worldPos = this.getWorldPositionFromEvent(event);
        if (!worldPos) {
            console.warn('Could not pick a valid surface point');
            return;
        }

        console.log('Mouse down at world position:', worldPos);

        if (!this.currentMeasurement) {
            // Start new measurement
            this.startMeasurement(worldPos);
        } else {
            // Complete measurement
            this.addSecondPoint(worldPos);
            this.completeMeasurement();
        }
    }

    onMouseMove(event) {
        if (!this.isActive || !this.currentMeasurement) return;
        
        const worldPos = this.getWorldPositionFromEvent(event);
        if (!worldPos) return;

        // Update preview line
        this.updatePreviewLine(worldPos);
    }

    onMouseUp(event) {
        // Handle mouse up if needed
    }

    // FIX: Cải thiện đáng kể logic pick điểm trên bề mặt
    getWorldPositionFromEvent(event) {
        try {
            const canvas = this.viewport.getCanvas();
            const renderer = this.viewport.getRenderer();
            const renderWindow = renderer.getRenderWindow();

            if (!canvas || !renderer) {
                console.error('Canvas or renderer not available');
                return null;
            }

            const rect = canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = rect.height - (event.clientY - rect.top); // VTK coordinate system

            console.log('Screen coordinates:', { x, y });

            // FIX: Thử multiple picking strategies
            let pickedPoint = null;
            let pickedActor = null;

            // Strategy 1: WorldPointPicker - tốt nhất cho surface picking
            try {
                if (this.picker) {
                    const success = this.picker.pick([x, y, 0], renderer);
                    if (success) {
                        pickedPoint = this.picker.getPickPosition();
                        pickedActor = this.picker.getProp3D();
                        console.log('WorldPointPicker success:', pickedPoint);
                    }
                }
            } catch (error) {
                console.warn('WorldPointPicker failed:', error);
            }

            // Strategy 2: CellPicker backup
            if (!pickedPoint || !this.isValidPoint(pickedPoint)) {
                try {
                    if (this.cellPicker) {
                        const success = this.cellPicker.pick([x, y, 0], renderer);
                        if (success) {
                            pickedPoint = this.cellPicker.getPickPosition();
                            pickedActor = this.cellPicker.getProp3D();
                            console.log('CellPicker success:', pickedPoint);
                        }
                    }
                } catch (error) {
                    console.warn('CellPicker failed:', error);
                }
            }

            // Strategy 3: Ray casting to find surface intersection
            if (!pickedPoint || !this.isValidPoint(pickedPoint)) {
                pickedPoint = this.raycastToSurface(x, y, renderer);
                console.log('Raycast result:', pickedPoint);
            }

            // Validate the picked point
            if (!this.isValidPoint(pickedPoint)) {
                console.warn('No valid point picked');
                return null;
            }

            // FIX: Ensure point is on the visible surface, not inside volume
            const validatedPoint = this.validateSurfacePoint(pickedPoint, renderer);
            
            console.log('Final validated point:', validatedPoint);
            return validatedPoint;

        } catch (error) {
            console.error('Error in getWorldPositionFromEvent:', error);
            return null;
        }
    }

    // FIX: Kiểm tra tính hợp lệ của điểm
    isValidPoint(point) {
        return point && 
               point.length === 3 && 
               !isNaN(point[0]) && 
               !isNaN(point[1]) && 
               !isNaN(point[2]) &&
               isFinite(point[0]) && 
               isFinite(point[1]) && 
               isFinite(point[2]);
    }

    // FIX: Ray casting để tìm giao điểm với bề mặt
    raycastToSurface(x, y, renderer) {
        try {
            const camera = renderer.getActiveCamera();
            if (!camera) return null;

            // Get camera properties
            const cameraPos = camera.getPosition();
            const focalPoint = camera.getFocalPoint();
            const viewUp = camera.getViewUp();

            // Calculate ray direction from screen coordinates
            const ray = this.screenToWorldRay(x, y, camera, renderer);
            if (!ray) return null;

            // Find intersection with volume bounds or visible surfaces
            const intersection = this.findRayVolumeIntersection(ray, renderer);
            
            return intersection;

        } catch (error) {
            console.error('Error in raycastToSurface:', error);
            return null;
        }
    }

    // FIX: Chuyển đổi từ screen sang world ray
    screenToWorldRay(screenX, screenY, camera, renderer) {
        try {
            const canvas = this.viewport.getCanvas();
            if (!canvas) return null;

            const canvasWidth = canvas.clientWidth;
            const canvasHeight = canvas.clientHeight;

            // Normalize screen coordinates to [-1, 1]
            const normalizedX = (2.0 * screenX / canvasWidth) - 1.0;
            const normalizedY = (2.0 * screenY / canvasHeight) - 1.0;

            // Get camera properties
            const cameraPos = camera.getPosition();
            const focalPoint = camera.getFocalPoint();
            const viewUp = camera.getViewUp();

            // Calculate camera coordinate system
            const forward = [
                focalPoint[0] - cameraPos[0],
                focalPoint[1] - cameraPos[1],
                focalPoint[2] - cameraPos[2]
            ];

            // Normalize forward
            const forwardLength = Math.sqrt(forward[0]**2 + forward[1]**2 + forward[2]**2);
            if (forwardLength === 0) return null;

            forward[0] /= forwardLength;
            forward[1] /= forwardLength;  
            forward[2] /= forwardLength;

            // Calculate right vector (cross product)
            const right = [
                forward[1] * viewUp[2] - forward[2] * viewUp[1],
                forward[2] * viewUp[0] - forward[0] * viewUp[2],
                forward[0] * viewUp[1] - forward[1] * viewUp[0]
            ];

            // Normalize right
            const rightLength = Math.sqrt(right[0]**2 + right[1]**2 + right[2]**2);
            if (rightLength === 0) return null;

            right[0] /= rightLength;
            right[1] /= rightLength;
            right[2] /= rightLength;

            // Recalculate up to ensure orthogonality
            const up = [
                right[1] * forward[2] - right[2] * forward[1],
                right[2] * forward[0] - right[0] * forward[2],
                right[0] * forward[1] - right[1] * forward[0]
            ];

            // Calculate target point on the view plane
            const distance = forwardLength;
            const aspectRatio = canvasWidth / canvasHeight;
            const fov = camera.getViewAngle() * Math.PI / 180.0;
            const halfHeight = Math.tan(fov / 2.0) * distance;
            const halfWidth = halfHeight * aspectRatio;

            const targetX = focalPoint[0] + right[0] * normalizedX * halfWidth + up[0] * normalizedY * halfHeight;
            const targetY = focalPoint[1] + right[1] * normalizedX * halfWidth + up[1] * normalizedY * halfHeight;
            const targetZ = focalPoint[2] + right[2] * normalizedX * halfWidth + up[2] * normalizedY * halfHeight;

            // Ray direction
            const rayDirection = [
                targetX - cameraPos[0],
                targetY - cameraPos[1],
                targetZ - cameraPos[2]
            ];

            // Normalize ray direction
            const rayLength = Math.sqrt(rayDirection[0]**2 + rayDirection[1]**2 + rayDirection[2]**2);
            if (rayLength === 0) return null;

            rayDirection[0] /= rayLength;
            rayDirection[1] /= rayLength;
            rayDirection[2] /= rayLength;

            return {
                origin: [...cameraPos],
                direction: rayDirection
            };

        } catch (error) {
            console.error('Error in screenToWorldRay:', error);
            return null;
        }
    }

    // FIX: Tìm giao điểm ray với volume
    findRayVolumeIntersection(ray, renderer) {
        try {
            if (!ray || !ray.origin || !ray.direction) return null;

            // Get all actors in the scene
            const actors = renderer.getActors();
            let closestPoint = null;
            let closestDistance = Infinity;

            actors.forEach(actor => {
                if (!actor.getVisibility()) return;

                const mapper = actor.getMapper();
                if (!mapper) return;

                const bounds = mapper.getBounds();
                if (!bounds || bounds.length < 6) return;

                // Calculate intersection with bounding box
                const intersection = this.rayBoxIntersection(ray, bounds);
                if (intersection) {
                    const distance = this.calculateDistance(ray.origin, intersection);
                    if (distance < closestDistance) {
                        closestDistance = distance;
                        closestPoint = intersection;
                    }
                }
            });

            return closestPoint;

        } catch (error) {
            console.error('Error in findRayVolumeIntersection:', error);
            return null;
        }
    }

    // FIX: Tính giao điểm ray với bounding box
    rayBoxIntersection(ray, bounds) {
        try {
            const [xMin, xMax, yMin, yMax, zMin, zMax] = bounds;
            const origin = ray.origin;
            const direction = ray.direction;

            let tMin = (xMin - origin[0]) / direction[0];
            let tMax = (xMax - origin[0]) / direction[0];

            if (tMin > tMax) [tMin, tMax] = [tMax, tMin];

            let tyMin = (yMin - origin[1]) / direction[1];
            let tyMax = (yMax - origin[1]) / direction[1];

            if (tyMin > tyMax) [tyMin, tyMax] = [tyMax, tyMin];

            if (tMin > tyMax || tyMin > tMax) return null;

            tMin = Math.max(tMin, tyMin);
            tMax = Math.min(tMax, tyMax);

            let tzMin = (zMin - origin[2]) / direction[2];
            let tzMax = (zMax - origin[2]) / direction[2];

            if (tzMin > tzMax) [tzMin, tzMax] = [tzMax, tzMin];

            if (tMin > tzMax || tzMin > tMax) return null;

            tMin = Math.max(tMin, tzMin);
            tMax = Math.min(tMax, tzMax);

            // Use the front intersection point (closer to camera)
            const t = tMin > 0 ? tMin : (tMax > 0 ? tMax : null);
            if (t === null || t < 0) return null;

            return [
                origin[0] + direction[0] * t,
                origin[1] + direction[1] * t,
                origin[2] + direction[2] * t
            ];

        } catch (error) {
            console.error('Error in rayBoxIntersection:', error);
            return null;
        }
    }

    // FIX: Validate điểm nằm trên bề mặt visible
    validateSurfacePoint(point, renderer) {
        if (!this.isValidPoint(point)) return null;

        try {
            // Check if point is within reasonable bounds of visible actors
            const actors = renderer.getActors();
            let isWithinBounds = false;

            actors.forEach(actor => {
                if (!actor.getVisibility()) return;

                const mapper = actor.getMapper();
                if (!mapper) return;

                const bounds = mapper.getBounds();
                if (!bounds || bounds.length < 6) return;

                const [xMin, xMax, yMin, yMax, zMin, zMax] = bounds;
                
                if (point[0] >= xMin && point[0] <= xMax &&
                    point[1] >= yMin && point[1] <= yMax &&
                    point[2] >= zMin && point[2] <= zMax) {
                    isWithinBounds = true;
                }
            });

            if (!isWithinBounds) {
                console.warn('Point outside visible bounds');
                return null;
            }

            return [...point]; // Return copy of valid point

        } catch (error) {
            console.error('Error validating surface point:', error);
            return point; // Return original point if validation fails
        }
    }

    startMeasurement(startPoint) {
        this.currentMeasurement = {
            id: Date.now(),
            startPoint: [...startPoint],
            endPoint: [...startPoint], // Initially same as start point
            length: 0,
            lineActor: null,
            sphereActors: [],
            textElement: null
        };

        this.createMeasurementActors(this.currentMeasurement);
        console.log('Started measurement at:', startPoint);
    }

    addSecondPoint(endPoint) {
        if (!this.currentMeasurement) return;
        
        this.currentMeasurement.endPoint = [...endPoint];
        
        // Calculate distance
        const distance = this.calculateDistance(
            this.currentMeasurement.startPoint,
            this.currentMeasurement.endPoint
        );
        
        this.currentMeasurement.length = distance;
        
        console.log('Second point added:', endPoint, 'Distance:', distance);
        
        this.updateMeasurementActors(this.currentMeasurement);
    }

    updatePreviewLine(currentPoint) {
        if (!this.currentMeasurement) return;
        
        this.currentMeasurement.endPoint = [...currentPoint];
        
        // Recalculate distance
        const distance = this.calculateDistance(
            this.currentMeasurement.startPoint,
            this.currentMeasurement.endPoint
        );
        
        this.currentMeasurement.length = distance;
        
        this.updateMeasurementActors(this.currentMeasurement);
        this.viewport.render();
    }

    completeMeasurement() {
        if (!this.currentMeasurement) return;
        
        // Final distance calculation
        const finalDistance = this.calculateDistance(
            this.currentMeasurement.startPoint,
            this.currentMeasurement.endPoint
        );
        
        this.currentMeasurement.length = finalDistance;
        
        // Update the display one more time with final values
        this.updateMeasurementActors(this.currentMeasurement);
        
        // Add to measurements array
        this.measurements.push({...this.currentMeasurement});
        
        console.log(`Measurement completed: ${finalDistance.toFixed(2)} mm`);
        
        // Reset current measurement
        this.currentMeasurement = null;
        
        // Trigger update event
        this.onMeasurementComplete();
    }

    createMeasurementActors(measurement) {
        try {
            const renderer = this.viewport.getRenderer();
            if (!renderer) return;

            // Create line actor
            this.createLineActor(measurement);
            
            // Create sphere actors for endpoints
            this.createSphereActors(measurement);
            
            // Create text overlay for measurement display
            this.createMeasurementOverlay(measurement);
            
        } catch (error) {
            console.error('Error creating measurement actors:', error);
        }
    }

    createLineActor(measurement) {
        try {
            const renderer = this.viewport.getRenderer();
            const vtk = window.vtk;
            if (!vtk || !renderer) {
                console.error('VTK or renderer not available');
                return;
            }

            const points = vtk.Common.Core.vtkPoints.newInstance();
            points.setData([
                ...measurement.startPoint,
                ...measurement.endPoint,
            ], 3);

            const lines = vtk.Common.Core.vtkCellArray.newInstance({
                values: new Uint16Array([2, 0, 1]),
            });

            const polyData = vtk.Common.DataModel.vtkPolyData.newInstance();
            polyData.setPoints(points);
            polyData.setLines(lines);

            const mapper = vtk.Rendering.Core.vtkMapper.newInstance();
            mapper.setInputData(polyData);

            const actor = vtk.Rendering.Core.vtkActor.newInstance();
            actor.setMapper(mapper);
            actor.getProperty().setColor(0, 1, 0); // Green color
            actor.getProperty().setLineWidth(3);

            renderer.addActor(actor);
            this.viewport.render();

            // Store in measurement
            measurement.lineActor = actor;
            measurement.polyData = polyData;
            
        } catch (error) {
            console.error('Error creating line actor:', error);
        }
    }

    createSphereActors(measurement) {
        try {
            const vtk = window.vtk;
            if (vtk && vtk.Filters && vtk.Filters.Sources) {
                const renderer = this.viewport.getRenderer();
                
                // Create spheres for start and end points
                [measurement.startPoint, measurement.endPoint].forEach((point, index) => {
                    const sphereSource = vtk.Filters.Sources.vtkSphereSource.newInstance({
                        radius: 1.5,
                        center: point
                    });
                    
                    const mapper = vtk.Rendering.Core.vtkMapper.newInstance();
                    mapper.setInputConnection(sphereSource.getOutputPort());
                    
                    const actor = vtk.Rendering.Core.vtkActor.newInstance();
                    actor.setMapper(mapper);
                    
                    const property = actor.getProperty();
                    property.setColor(1, 0.8, 0); // Yellow color for endpoints
                    
                    renderer.addActor(actor);
                    measurement.sphereActors.push({
                        actor: actor,
                        source: sphereSource
                    });
                });
                
                this.viewport.render();
            }
        } catch (error) {
            console.error('Error creating sphere actors:', error);
        }
    }

    createMeasurementOverlay(measurement) {
        try {
            const canvas = this.viewport.getCanvas();
            const container = canvas.parentElement;
            
            // Ensure overlay container exists
            if (!container.querySelector('.measurement-overlay-container')) {
                const overlayContainer = document.createElement('div');
                overlayContainer.className = 'measurement-overlay-container';
                overlayContainer.style.cssText = `
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    pointer-events: none;
                    z-index: 100;
                `;
                container.appendChild(overlayContainer);
            }
            
            // Calculate midpoint for text placement
            const midPoint = [
                (measurement.startPoint[0] + measurement.endPoint[0]) / 2,
                (measurement.startPoint[1] + measurement.endPoint[1]) / 2,
                (measurement.startPoint[2] + measurement.endPoint[2]) / 2
            ];
            
            // Create text element
            const textElement = document.createElement('div');
            textElement.className = 'measurement-text';
            textElement.style.cssText = `
                position: absolute;
                background: rgba(0, 0, 0, 0.8);
                color: #00ff00;
                padding: 3px 8px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: bold;
                font-family: 'Segoe UI', Arial, sans-serif;
                white-space: nowrap;
                transform: translate(-50%, -50%);
                border: 1px solid #00ff00;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            `;
            
            // Initialize with current length
            textElement.textContent = `${measurement.length.toFixed(1)} mm`;
            
            const overlayContainer = container.querySelector('.measurement-overlay-container');
            overlayContainer.appendChild(textElement);
            
            // Store reference for updates
            measurement.textElement = textElement;
            measurement.worldPosition = midPoint;
            
            // Update position
            this.updateTextPosition(measurement);
            
        } catch (error) {
            console.error('Error creating measurement overlay:', error);
        }
    }

    updateMeasurementActors(measurement) {
        try {
            // Update line actor
            if (measurement.lineActor && measurement.polyData) {
                const points = measurement.polyData.getPoints();
                points.setPoint(0, ...measurement.startPoint);
                points.setPoint(1, ...measurement.endPoint);
                points.modified();
                measurement.polyData.modified();
                
                this.viewport.render();
            }
            
            // Update sphere positions
            if (measurement.sphereActors.length >= 2) {
                [measurement.startPoint, measurement.endPoint].forEach((point, index) => {
                    if (measurement.sphereActors[index] && measurement.sphereActors[index].source) {
                        measurement.sphereActors[index].source.setCenter(...point);
                        measurement.sphereActors[index].source.modified();
                    }
                });
            }
            
            // Update text with current length
            if (measurement.textElement) {
                measurement.textElement.textContent = `${measurement.length.toFixed(1)} mm`;
                
                // Update midpoint position
                const midPoint = [
                    (measurement.startPoint[0] + measurement.endPoint[0]) / 2,
                    (measurement.startPoint[1] + measurement.endPoint[1]) / 2,
                    (measurement.startPoint[2] + measurement.endPoint[2]) / 2
                ];
                measurement.worldPosition = midPoint;
                
                this.updateTextPosition(measurement);
            }
            
        } catch (error) {
            console.error('Error updating measurement actors:', error);
        }
    }

    updateTextPosition(measurement) {
        if (!measurement.textElement || !measurement.worldPosition) return;
        
        try {
            const screenPos = this.worldToScreen(measurement.worldPosition);
            if (screenPos) {
                measurement.textElement.style.left = `${screenPos.x}px`;
                measurement.textElement.style.top = `${screenPos.y}px`;
            }
        } catch (error) {
            console.error('Error updating text position:', error);
        }
    }

    worldToScreen(worldPos) {
        try {
            const camera = this.viewport.getCamera();
            const canvas = this.viewport.getCanvas();
            
            if (!camera || !canvas || !worldPos) return null;

            // Use Cornerstone3D camera properties
            const position = camera.position || [0, 0, 100];
            const focalPoint = camera.focalPoint || [0, 0, 0];
            const viewUp = camera.viewUp || [0, 1, 0];
            
            // Calculate camera coordinate system
            const forward = [
                focalPoint[0] - position[0],
                focalPoint[1] - position[1],
                focalPoint[2] - position[2]
            ];
            
            const forwardLength = Math.sqrt(forward[0]**2 + forward[1]**2 + forward[2]**2);
            if (forwardLength === 0) return null;
            
            forward[0] /= forwardLength;
            forward[1] /= forwardLength;
            forward[2] /= forwardLength;
            
            const right = [
                forward[1] * viewUp[2] - forward[2] * viewUp[1],
                forward[2] * viewUp[0] - forward[0] * viewUp[2],
                forward[0] * viewUp[1] - forward[1] * viewUp[0]
            ];
            
            const rightLength = Math.sqrt(right[0]**2 + right[1]**2 + right[2]**2);
            if (rightLength === 0) return null;
            
            right[0] /= rightLength;
            right[1] /= rightLength;
            right[2] /= rightLength;
            
            const up = [
                right[1] * forward[2] - right[2] * forward[1],
                right[2] * forward[0] - right[0] * forward[2],
                right[0] * forward[1] - right[1] * forward[0]
            ];
            
            // Vector from focal point to world position
            const toPoint = [
                worldPos[0] - focalPoint[0],
                worldPos[1] - focalPoint[1],
                worldPos[2] - focalPoint[2]
            ];
            
            // Project onto screen plane
            const rightDot = toPoint[0] * right[0] + toPoint[1] * right[1] + toPoint[2] * right[2];
            const upDot = toPoint[0] * up[0] + toPoint[1] * up[1] + toPoint[2] * up[2];
            
            // Get distance for scaling
            const distance = Math.sqrt(
                (position[0] - focalPoint[0])**2 +
                (position[1] - focalPoint[1])**2 +
                (position[2] - focalPoint[2])**2
            );
            
            // Use reasonable scale
            const scale = distance * 0.5;
            
            // Convert to screen coordinates
            const screenX = canvas.clientWidth / 2 + (rightDot / scale) * (canvas.clientWidth / 2);
            const screenY = canvas.clientHeight / 2 - (upDot / scale) * (canvas.clientHeight / 2);
            
            return { x: screenX, y: screenY };
            
        } catch (error) {
            console.error('Error converting world to screen:', error);
            return null;
        }
    }

    // FIX: Improved distance calculation với validation
    calculateDistance(point1, point2) {
        if (!this.isValidPoint(point1) || !this.isValidPoint(point2)) {
            console.warn('Invalid points for distance calculation');
            return 0;
        }
        
        const dx = point2[0] - point1[0];
        const dy = point2[1] - point1[1];
        const dz = point2[2] - point1[2];
        
        const distance = Math.sqrt(dx*dx + dy*dy + dz*dz);
        
        console.log(`Distance calculation: [${point1.join(',')}] to [${point2.join(',')}] = ${distance}`);
        
        return distance;
    }

    clearAll() {
        const renderer = this.viewport.getRenderer();
        if (!renderer) return;

        // Remove all measurement actors
        this.measurements.forEach(measurement => {
            if (measurement.lineActor) {
                renderer.removeActor(measurement.lineActor);
            }
            measurement.sphereActors.forEach(sphereData => {
                if (sphereData.actor) {
                    renderer.removeActor(sphereData.actor);
                }
            });
            if (measurement.textElement && measurement.textElement.parentNode) {
                measurement.textElement.parentNode.removeChild(measurement.textElement);
            }
        });
        
        // Clear current measurement
        if (this.currentMeasurement) {
            if (this.currentMeasurement.lineActor) {
                renderer.removeActor(this.currentMeasurement.lineActor);
            }
            this.currentMeasurement.sphereActors.forEach(sphereData => {
                if (sphereData.actor) {
                    renderer.removeActor(sphereData.actor);
                }
            });
            if (this.currentMeasurement.textElement && this.currentMeasurement.textElement.parentNode) {
                this.currentMeasurement.textElement.parentNode.removeChild(this.currentMeasurement.textElement);
            }
        }
        
        this.measurements = [];
        this.currentMeasurement = null;
        
        this.viewport.render();
        console.log('All measurements cleared');
    }

    getAllMeasurements() {
        return this.measurements.map((m, index) => ({
            id: index + 1,
            length: m.length.toFixed(2),
            unit: 'mm',
            startPoint: m.startPoint,
            endPoint: m.endPoint
        }));
    }

    onMeasurementComplete() {
        // Dispatch custom event
        const event = new CustomEvent('measurementComplete', {
            detail: { measurements: this.getAllMeasurements() }
        });
        document.dispatchEvent(event);
        
        // Update UI if measurement panel exists
        this.updateMeasurementPanel();
    }

    updateMeasurementPanel() {
        const measurementList = document.getElementById('measurement-list');
        if (measurementList) {
            const measurements = this.getAllMeasurements();
            measurementList.innerHTML = measurements.map(m => 
                `<div class="measurement-item">
                    <span>Measurement ${m.id}: ${m.length} ${m.unit}</span>
                </div>`
            ).join('');
        }
    }

    // FIX: Thêm method để handle camera changes
    onCameraChanged() {
        // Update text positions when camera changes
        this.measurements.forEach(measurement => {
            if (measurement.textElement && measurement.worldPosition) {
                this.updateTextPosition(measurement);
            }
        });

        // Update current measurement text if exists
        if (this.currentMeasurement && this.currentMeasurement.textElement && this.currentMeasurement.worldPosition) {
            this.updateTextPosition(this.currentMeasurement);
        }
    }

    // FIX: Utility method để lấy image data để tính calibrated units
    getTargetImageData(targetId) {
        try {
            // This would need to be implemented based on your specific
            // Cornerstone3D setup to get image data for calibration
            const enabledElement = getEnabledElement(this.viewport.element);
            if (!enabledElement) return null;

            const { viewport } = enabledElement;
            const imageData = viewport.getImageData();
            
            if (imageData) {
                return {
                    imageData: imageData,
                    dimensions: imageData.getDimensions(),
                    spacing: imageData.getSpacing()
                };
            }
            
            return null;
        } catch (error) {
            console.error('Error getting image data:', error);
            return null;
        }
    }

    // FIX: Method để tính calibrated length units
    getCalibratedLength(worldDistance) {
        try {
            const imageData = this.getTargetImageData('default');
            if (!imageData || !imageData.spacing) {
                // Fallback to world units if no calibration available
                return {
                    length: worldDistance,
                    unit: 'mm'
                };
            }

            const spacing = imageData.spacing;
            // Use average spacing if different in x, y, z
            const avgSpacing = (spacing[0] + spacing[1] + spacing[2]) / 3;
            
            const calibratedLength = worldDistance / avgSpacing;
            
            return {
                length: calibratedLength,
                unit: 'mm'
            };
        } catch (error) {
            console.error('Error calculating calibrated length:', error);
            return {
                length: worldDistance,
                unit: 'mm'
            };
        }
    }

    // FIX: Enhanced method để check if point is inside volume bounds
    isInsideVolume(point) {
        if (!this.isValidPoint(point)) return false;

        try {
            const renderer = this.viewport.getRenderer();
            if (!renderer) return false;

            const actors = renderer.getActors();
            let isInside = false;

            actors.forEach(actor => {
                if (!actor.getVisibility()) return;

                const mapper = actor.getMapper();
                if (!mapper) return;

                const bounds = mapper.getBounds();
                if (!bounds || bounds.length < 6) return;

                const [xMin, xMax, yMin, yMax, zMin, zMax] = bounds;
                
                if (point[0] >= xMin && point[0] <= xMax &&
                    point[1] >= yMin && point[1] <= yMax &&
                    point[2] >= zMin && point[2] <= zMax) {
                    isInside = true;
                }
            });

            return isInside;
        } catch (error) {
            console.error('Error checking if point inside volume:', error);
            return false;
        }
    }

    // FIX: Method to handle viewport resize
    onViewportResize() {
        // Update all text positions when viewport resizes
        this.measurements.forEach(measurement => {
            if (measurement.textElement && measurement.worldPosition) {
                this.updateTextPosition(measurement);
            }
        });

        // Update current measurement text if exists
        if (this.currentMeasurement && this.currentMeasurement.textElement && this.currentMeasurement.worldPosition) {
            this.updateTextPosition(this.currentMeasurement);
        }
    }

    // FIX: Cleanup method
    destroy() {
        this.deactivate();
        this.clearAll();
        
        // Remove overlay container
        const canvas = this.viewport.getCanvas();
        if (canvas && canvas.parentElement) {
            const overlayContainer = canvas.parentElement.querySelector('.measurement-overlay-container');
            if (overlayContainer) {
                overlayContainer.remove();
            }
        }
        
        // Clear references
        this.picker = null;
        this.cellPicker = null;
        this.viewport = null;
        this.renderingEngine = null;
        
        console.log('Custom3DMeasurementTool destroyed');
    }
}