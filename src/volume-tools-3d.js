/**
 * 3D Volume Tools Module
 * Advanced tools for 3D volume viewport interactions
 */

import * as cornerstone from '@cornerstonejs/core';

class VolumeTools3D {
    constructor() {
        this.activeToolName = 'rotate';
        this.viewport = null;
        this.isInitialized = false;
        this.isMouseDown = false;
        this.lastMouse = { x: 0, y: 0 };
        this.currentOpacity = 0.5;
        this.renderingMode = 'VR'; // Volume Rendering
    }

    /**
     * Initialize 3D volume tools
     * @param {Object} viewport - Cornerstone 3D volume viewport
     */
    async initializeTools(viewport) {
        try {
            this.viewport = viewport;
            
            if (!this.isInitialized) {
                // Set up mouse interactions for 3D
                this.setupMouseHandlers();
                this.isInitialized = true;
                console.log('3D volume tools initialized successfully');
            }
            
            // Set initial tool to Rotate
            this.setActiveTool('Rotate');
            
        } catch (error) {
            console.error('Error initializing 3D volume tools:', error);
            throw error;
        }
    }

    /**
     * Set up mouse handlers for 3D volume interactions
     */
    setupMouseHandlers() {
        if (!this.viewport?.element) {
            return;
        }

        const element = this.viewport.element;

        // Mouse down
        element.addEventListener('mousedown', (e) => {
            this.isMouseDown = true;
            this.lastMouse = { x: e.clientX, y: e.clientY };
            e.preventDefault();
        });

        // Mouse move
        element.addEventListener('mousemove', (e) => {
            if (!this.isMouseDown) return;

            const deltaX = e.clientX - this.lastMouse.x;
            const deltaY = e.clientY - this.lastMouse.y;

            this.handleMouseMove(deltaX, deltaY);

            this.lastMouse = { x: e.clientX, y: e.clientY };
            e.preventDefault();
        });

        // Mouse up
        element.addEventListener('mouseup', (e) => {
            this.isMouseDown = false;
            e.preventDefault();
        });

        // Mouse wheel for zooming
        element.addEventListener('wheel', (e) => {
            this.handleWheel(e.deltaY);
            e.preventDefault();
        });

        console.log('3D mouse handlers set up');
    }

    /**
     * Handle mouse movement based on active tool
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handleMouseMove(deltaX, deltaY) {
        if (!this.viewport) return;

        try {
            switch (this.activeToolName) {
                case 'rotate':
                    this.handleRotate(deltaX, deltaY);
                    break;
                case 'pan':
                    this.handlePan(deltaX, deltaY);
                    break;
                case 'zoom':
                    this.handleZoom(deltaY);
                    break;
                case 'opacity':
                    this.handleOpacityAdjust(deltaX, deltaY);
                    break;
                default:
                    break;
            }
        } catch (error) {
            console.error('Error handling mouse move:', error);
        }
    }

    /**
     * Handle 3D rotation
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handleRotate(deltaX, deltaY) {
        try {
            const camera = this.viewport.getCamera();
            
            // Calculate rotation sensitivity
            const rotationSpeed = 0.5;
            const rotationX = deltaY * rotationSpeed;
            const rotationY = deltaX * rotationSpeed;

            // Apply rotation around camera's up and right vectors
            // This is a simplified rotation - in a full implementation,
            // you'd use proper 3D rotation matrices
            
            // Get current camera vectors
            const viewPlaneNormal = camera.viewPlaneNormal;
            const viewUp = camera.viewUp;
            
            // Create a simplified rotation by adjusting camera position
            const focalPoint = camera.focalPoint;
            const position = camera.position;
            
            // Calculate vector from focal point to camera position
            const cameraVector = [
                position[0] - focalPoint[0],
                position[1] - focalPoint[1],
                position[2] - focalPoint[2]
            ];
            
            // Apply simple rotation (this is a basic implementation)
            const distance = Math.sqrt(
                cameraVector[0] ** 2 + cameraVector[1] ** 2 + cameraVector[2] ** 2
            );
            
            // Horizontal rotation (Y-axis)
            const angleY = (rotationY * Math.PI) / 180;
            const newX = cameraVector[0] * Math.cos(angleY) - cameraVector[2] * Math.sin(angleY);
            const newZ = cameraVector[0] * Math.sin(angleY) + cameraVector[2] * Math.cos(angleY);
            
            // Vertical rotation (around perpendicular axis)
            const angleX = (rotationX * Math.PI) / 180;
            const cosX = Math.cos(angleX);
            const sinX = Math.sin(angleX);
            
            // Update camera position
            camera.position = [
                focalPoint[0] + newX * cosX,
                focalPoint[1] + cameraVector[1] * cosX + distance * sinX * 0.1,
                focalPoint[2] + newZ * cosX
            ];

            this.viewport.setCamera(camera);
            this.viewport.render();
        } catch (error) {
            console.error('Error handling rotation:', error);
        }
    }

    /**
     * Handle 3D panning
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handlePan(deltaX, deltaY) {
        try {
            const camera = this.viewport.getCamera();
            const canvas = this.viewport.getCanvas();
            
            // Calculate pan delta in world coordinates
            const { width, height } = canvas;
            const panSpeed = 0.001;
            const panX = (deltaX / width) * panSpeed;
            const panY = -(deltaY / height) * panSpeed;

            // Update camera focal point and position together
            camera.focalPoint[0] += panX;
            camera.focalPoint[1] += panY;
            camera.position[0] += panX;
            camera.position[1] += panY;

            this.viewport.setCamera(camera);
            this.viewport.render();
        } catch (error) {
            console.error('Error handling pan:', error);
        }
    }

    /**
     * Handle 3D zoom
     * @param {number} delta - Zoom delta
     */
    handleZoom(delta) {
        this.handleWheel(delta);
    }

    /**
     * Handle wheel zoom for 3D viewport
     * @param {number} deltaY - Wheel delta
     */
    handleWheel(deltaY) {
        try {
            const camera = this.viewport.getCamera();
            const zoomFactor = deltaY > 0 ? 1.1 : 0.9;
            
            // Calculate camera distance from focal point
            const focalPoint = camera.focalPoint;
            const position = camera.position;
            
            const direction = [
                position[0] - focalPoint[0],
                position[1] - focalPoint[1],
                position[2] - focalPoint[2]
            ];
            
            // Apply zoom by moving camera closer/farther from focal point
            camera.position = [
                focalPoint[0] + direction[0] * zoomFactor,
                focalPoint[1] + direction[1] * zoomFactor,
                focalPoint[2] + direction[2] * zoomFactor
            ];

            this.viewport.setCamera(camera);
            this.viewport.render();
        } catch (error) {
            console.error('Error handling wheel zoom:', error);
        }
    }

    /**
     * Handle opacity adjustment
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handleOpacityAdjust(deltaX, deltaY) {
        try {
            // Adjust opacity based on mouse movement
            const opacityDelta = deltaX * 0.01;
            this.currentOpacity = Math.max(0, Math.min(1, this.currentOpacity + opacityDelta));
            
            // Apply opacity to volume
            const volumeActors = this.viewport.getActors();
            if (volumeActors.length > 0) {
                const volumeActor = volumeActors[0];
                const volumeProperty = volumeActor.getProperty();
                
                // Update scalar opacity
                const opacityFunction = volumeProperty.getScalarOpacity(0);
                opacityFunction.removeAllPoints();
                opacityFunction.addPoint(0, 0.0);
                opacityFunction.addPoint(128, this.currentOpacity * 0.5);
                opacityFunction.addPoint(255, this.currentOpacity);
                
                this.viewport.render();
                
                // Update UI if opacity control exists
                const opacitySlider = document.getElementById('opacity-slider');
                if (opacitySlider) {
                    opacitySlider.value = this.currentOpacity;
                }
                
                console.log('Volume opacity adjusted to:', this.currentOpacity);
            }
        } catch (error) {
            console.error('Error adjusting opacity:', error);
        }
    }

    /**
     * Set active tool
     * @param {string} toolName - Name of the tool to activate
     */
    setActiveTool(toolName) {
        try {
            switch (toolName) {
                case 'Rotate':
                    this.activeToolName = 'rotate';
                    break;
                case 'Pan':
                    this.activeToolName = 'pan';
                    break;
                case 'Zoom':
                    this.activeToolName = 'zoom';
                    break;
                case 'Opacity':
                    this.activeToolName = 'opacity';
                    break;
                default:
                    console.warn('Unknown 3D tool:', toolName);
                    return;
            }
            
            console.log('Active 3D tool set to:', toolName);
            
        } catch (error) {
            console.error('Error setting active 3D tool:', error);
        }
    }

    /**
     * Set volume opacity
     * @param {number} opacity - Opacity value (0-1)
     */
    setVolumeOpacity(opacity) {
        try {
            this.currentOpacity = Math.max(0, Math.min(1, opacity));
            
            const volumeActors = this.viewport.getActors();
            if (volumeActors.length > 0) {
                const volumeActor = volumeActors[0];
                const volumeProperty = volumeActor.getProperty();
                
                // Update scalar opacity
                const opacityFunction = volumeProperty.getScalarOpacity(0);
                opacityFunction.removeAllPoints();
                opacityFunction.addPoint(0, 0.0);
                opacityFunction.addPoint(128, this.currentOpacity * 0.5);
                opacityFunction.addPoint(255, this.currentOpacity);
                
                this.viewport.render();
                console.log('Volume opacity set to:', this.currentOpacity);
            }
        } catch (error) {
            console.error('Error setting volume opacity:', error);
        }
    }

    /**
     * Set rendering mode
     * @param {string} mode - Rendering mode ('VR', 'MIP', 'MinIP')
     */
    setRenderingMode(mode) {
        try {
            this.renderingMode = mode;
            
            // Apply rendering mode to volume
            const volumeActors = this.viewport.getActors();
            if (volumeActors.length > 0) {
                const volumeActor = volumeActors[0];
                const volumeProperty = volumeActor.getProperty();
                
                switch (mode) {
                    case 'MIP':
                        // Maximum Intensity Projection
                        volumeProperty.setBlendModeToMaximumIntensity();
                        break;
                    case 'MinIP':
                        // Minimum Intensity Projection
                        volumeProperty.setBlendModeToMinimumIntensity();
                        break;
                    case 'VR':
                    default:
                        // Volume Rendering (default)
                        volumeProperty.setBlendModeToComposite();
                        break;
                }
                
                this.viewport.render();
                console.log('Rendering mode set to:', mode);
            }
        } catch (error) {
            console.error('Error setting rendering mode:', error);
        }
    }

    /**
     * Reset view to default position
     */
    resetView() {
        if (!this.viewport) {
            console.warn('No viewport available for reset');
            return;
        }

        try {
            this.viewport.resetCamera();
            this.viewport.render();
            console.log('3D view reset successfully');
        } catch (error) {
            console.error('Error resetting 3D view:', error);
        }
    }

    /**
     * Get available 3D tools list
     * @returns {Array} List of available 3D tools
     */
    getAvailableTools() {
        return [
            { name: 'Rotate', description: 'Rotate volume in 3D space' },
            { name: 'Pan', description: 'Pan/move volume' },
            { name: 'Zoom', description: 'Zoom in/out' },
            { name: 'Opacity', description: 'Adjust volume opacity' }
        ];
    }

    /**
     * Get current tool status
     * @returns {Object} Current tool status
     */
    getToolStatus() {
        return {
            activeTool: this.activeToolName,
            opacity: this.currentOpacity,
            renderingMode: this.renderingMode,
            isInitialized: this.isInitialized
        };
    }

    /**
     * Destroy tools and cleanup
     */
    destroy() {
        try {
            // Remove event listeners
            if (this.viewport?.element) {
                const element = this.viewport.element;
                element.removeEventListener('mousedown', this.handleMouseDown);
                element.removeEventListener('mousemove', this.handleMouseMove);
                element.removeEventListener('mouseup', this.handleMouseUp);
                element.removeEventListener('wheel', this.handleWheel);
            }
            
            this.viewport = null;
            this.isInitialized = false;
            
            console.log('3D volume tools destroyed');
        } catch (error) {
            console.error('Error destroying 3D volume tools:', error);
        }
    }
}

export default VolumeTools3D;