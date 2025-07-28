/**
 * Basic Medical Tools Module
 * Simplified version without advanced tools for the prototype
 */

import * as cornerstone from '@cornerstonejs/core';

class MedicalTools {
    constructor() {
        this.activeToolName = 'pan';
        this.viewport = null;
        this.isInitialized = false;
        this.isMouseDown = false;
        this.lastMouse = { x: 0, y: 0 };
    }

    /**
     * Initialize basic tools with manual implementation
     * @param {Object} viewport - Cornerstone viewport
     */
    async initializeTools(viewport) {
        try {
            this.viewport = viewport;
            
            if (!this.isInitialized) {
                // Set up basic mouse interactions
                this.setupMouseHandlers();
                this.isInitialized = true;
                console.log('Basic medical tools initialized successfully');
            }
            
            // Set initial tool to Pan
            this.setActiveTool('Pan');
            
        } catch (error) {
            console.error('Error initializing medical tools:', error);
            throw error;
        }
    }

    /**
     * Set up basic mouse handlers for tools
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
            if (this.activeToolName === 'zoom') {
                this.handleWheel(e.deltaY);
                e.preventDefault();
            }
        });

        console.log('Mouse handlers set up');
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
                case 'pan':
                    this.handlePan(deltaX, deltaY);
                    break;
                case 'zoom':
                    this.handleZoom(deltaY);
                    break;
                case 'window-level':
                    this.handleWindowLevel(deltaX, deltaY);
                    break;
                default:
                    break;
            }
        } catch (error) {
            console.error('Error handling mouse move:', error);
        }
    }

    /**
     * Handle pan tool
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handlePan(deltaX, deltaY) {
        const camera = this.viewport.getCamera();
        const canvas = this.viewport.getCanvas();
        
        // Calculate pan delta in world coordinates
        const { width, height } = canvas;
        const panX = (deltaX / width) * camera.focalPoint[0] * 0.1;
        const panY = -(deltaY / height) * camera.focalPoint[1] * 0.1;

        // Update camera position
        camera.focalPoint[0] += panX;
        camera.focalPoint[1] += panY;
        camera.position[0] += panX;
        camera.position[1] += panY;

        this.viewport.setCamera(camera);
        this.viewport.render();
    }

    /**
     * Handle zoom tool
     * @param {number} delta - Zoom delta
     */
    handleZoom(delta) {
        this.handleWheel(delta);
    }

    /**
     * Handle wheel zoom
     * @param {number} deltaY - Wheel delta
     */
    handleWheel(deltaY) {
        const camera = this.viewport.getCamera();
        const zoomFactor = deltaY > 0 ? 0.9 : 1.1;
        
        // Update parallel scale for zoom
        if (camera.parallelScale) {
            camera.parallelScale *= zoomFactor;
        } else {
            // Fallback zoom method
            const distance = Math.sqrt(
                Math.pow(camera.position[0] - camera.focalPoint[0], 2) +
                Math.pow(camera.position[1] - camera.focalPoint[1], 2) +
                Math.pow(camera.position[2] - camera.focalPoint[2], 2)
            );
            const newDistance = distance * zoomFactor;
            const direction = [
                camera.position[0] - camera.focalPoint[0],
                camera.position[1] - camera.focalPoint[1],
                camera.position[2] - camera.focalPoint[2]
            ];
            const directionLength = Math.sqrt(direction[0] ** 2 + direction[1] ** 2 + direction[2] ** 2);
            direction[0] = direction[0] / directionLength * newDistance;
            direction[1] = direction[1] / directionLength * newDistance;
            direction[2] = direction[2] / directionLength * newDistance;
            
            camera.position = [
                camera.focalPoint[0] + direction[0],
                camera.focalPoint[1] + direction[1],
                camera.focalPoint[2] + direction[2]
            ];
        }

        this.viewport.setCamera(camera);
        this.viewport.render();
    }

    /**
     * Handle window/level tool
     * @param {number} deltaX - X movement delta
     * @param {number} deltaY - Y movement delta
     */
    handleWindowLevel(deltaX, deltaY) {
        const properties = this.viewport.getProperties();
        
        if (properties.voiRange) {
            const windowWidth = properties.voiRange.upper - properties.voiRange.lower;
            const windowCenter = (properties.voiRange.upper + properties.voiRange.lower) / 2;
            
            // Adjust window and level
            const newWindowWidth = Math.max(1, windowWidth + deltaX);
            const newWindowCenter = windowCenter + deltaY;
            
            this.setWindowLevel(newWindowCenter, newWindowWidth);
        }
    }

    /**
     * Set active tool
     * @param {string} toolName - Name of the tool to activate
     */
    setActiveTool(toolName) {
        try {
            switch (toolName) {
                case 'Pan':
                    this.activeToolName = 'pan';
                    break;
                case 'Zoom':
                    this.activeToolName = 'zoom';
                    break;
                case 'Window/Level':
                    this.activeToolName = 'window-level';
                    break;
                case 'Measure':
                    this.activeToolName = 'measure';
                    // Note: Measurement tool would need more complex implementation
                    console.log('Measurement tool selected (basic implementation)');
                    break;
                default:
                    console.warn('Unknown tool:', toolName);
                    return;
            }
            
            console.log('Active tool set to:', toolName);
            
        } catch (error) {
            console.error('Error setting active tool:', error);
        }
    }

    /**
     * Reset image view to default
     */
    resetView() {
        if (!this.viewport) {
            console.warn('No viewport available for reset');
            return;
        }

        try {
            this.viewport.resetCamera();
            this.viewport.render();
            console.log('View reset successfully');
        } catch (error) {
            console.error('Error resetting view:', error);
        }
    }

    /**
     * Fit image to viewport
     */
    fitToWindow() {
        if (!this.viewport) {
            console.warn('No viewport available for fit to window');
            return;
        }

        try {
            this.viewport.resetCamera();
            this.viewport.render();
            console.log('Image fitted to window');
        } catch (error) {
            console.error('Error fitting image to window:', error);
        }
    }

    /**
     * Set window/level values
     * @param {number} windowCenter - Window center value
     * @param {number} windowWidth - Window width value
     */
    setWindowLevel(windowCenter, windowWidth) {
        if (!this.viewport) {
            console.warn('No viewport available for window/level adjustment');
            return;
        }

        try {
            const properties = {
                voiRange: {
                    lower: windowCenter - windowWidth / 2,
                    upper: windowCenter + windowWidth / 2
                }
            };
            
            this.viewport.setProperties(properties);
            this.viewport.render();
            
            console.log('Window/Level set:', { windowCenter, windowWidth });
        } catch (error) {
            console.error('Error setting window/level:', error);
        }
    }

    /**
     * Get current viewport properties
     * @returns {Object} Current viewport properties
     */
    getViewportProperties() {
        if (!this.viewport) {
            return null;
        }

        try {
            return this.viewport.getProperties();
        } catch (error) {
            console.error('Error getting viewport properties:', error);
            return null;
        }
    }

    /**
     * Enable/disable tool interactions
     * @param {boolean} enabled - Whether tools should be enabled
     */
    setToolsEnabled(enabled) {
        try {
            if (enabled) {
                this.setActiveTool('Pan'); // Reset to pan tool
            } else {
                this.activeToolName = null;
            }
        } catch (error) {
            console.error('Error setting tools enabled state:', error);
        }
    }

    /**
     * Get available tools list
     * @returns {Array} List of available tools
     */
    getAvailableTools() {
        return [
            { name: 'Pan', description: 'Pan/move image' },
            { name: 'Zoom', description: 'Zoom in/out' },
            { name: 'Window/Level', description: 'Adjust window and level' },
            { name: 'Measure', description: 'Measure distances (basic)' }
        ];
    }

    /**
     * Clear all annotations and measurements
     */
    clearAnnotations() {
        if (!this.viewport) {
            return;
        }

        try {
            // For basic implementation, just render the viewport to refresh
            this.viewport.render();
            console.log('Annotations cleared');
        } catch (error) {
            console.error('Error clearing annotations:', error);
        }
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
            
            console.log('Medical tools destroyed');
        } catch (error) {
            console.error('Error destroying medical tools:', error);
        }
    }
}

export default MedicalTools;