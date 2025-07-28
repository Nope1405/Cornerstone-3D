/**
 * Cornerstone3D Viewer Module
 * Manages the medical imaging viewport and rendering
 */

import * as cornerstone from '@cornerstonejs/core';

class CornerstoneViewer {
    constructor(containerId) {
        this.containerId = containerId;
        this.renderingEngine = null;
        this.viewport = null;
        this.viewportId = 'CT_AXIAL_STACK';
        this.renderingEngineId = 'myRenderingEngine';
        this.isInitialized = false;
        this.currentImageId = null;
    }

    /**
     * Initialize Cornerstone3D rendering engine and viewport
     */
    async initialize() {
        try {
            console.log('Initializing Cornerstone3D viewer...');
            
            // Initialize Cornerstone3D
            await cornerstone.init();
            
            // Get the container element
            const container = document.getElementById(this.containerId);
            if (!container) {
                throw new Error(`Container element '${this.containerId}' not found`);
            }

            // Clear any existing content
            container.innerHTML = '';
            
            // Create viewport element
            const viewportElement = document.createElement('div');
            viewportElement.style.width = '100%';
            viewportElement.style.height = '100%';
            viewportElement.style.backgroundColor = '#000';
            container.appendChild(viewportElement);

            // Create rendering engine
            this.renderingEngine = new cornerstone.RenderingEngine(this.renderingEngineId);

            // Create viewport input
            const viewportInput = {
                viewportId: this.viewportId,
                element: viewportElement,
                type: cornerstone.Enums.ViewportType.STACK,
            };

            // Enable the viewport
            this.renderingEngine.enableElement(viewportInput);

            // Get viewport reference
            this.viewport = this.renderingEngine.getViewport(this.viewportId);

            this.isInitialized = true;
            console.log('Cornerstone3D viewer initialized successfully');

            // Show ready message
            this.showMessage('Viewer ready - Upload a DICOM file to begin');

        } catch (error) {
            console.error('Error initializing Cornerstone3D viewer:', error);
            this.showError(`Failed to initialize viewer: ${error.message}`);
            throw error;
        }
    }

    /**
     * Display a DICOM image in the viewport
     * @param {string} imageId - Cornerstone image ID
     * @param {Object} metadata - Image metadata
     */
    async displayImage(imageId, metadata = {}) {
        if (!this.isInitialized) {
            throw new Error('Viewer not initialized');
        }

        try {
            console.log('Displaying image:', imageId);
            
            // Show loading message
            this.showMessage('Loading image...', 'loading');

            // Set the stack
            await this.viewport.setStack([imageId]);

            // Store current image ID
            this.currentImageId = imageId;

            // Render the viewport
            this.viewport.render();

            // Update image information display
            this.updateImageInfo(metadata);

            console.log('Image displayed successfully');

        } catch (error) {
            console.error('Error displaying image:', error);
            this.showError(`Failed to display image: ${error.message}`);
            throw error;
        }
    }

    /**
     * Display multiple images as a stack
     * @param {Array} imageIds - Array of Cornerstone image IDs
     * @param {Object} metadata - Stack metadata
     */
    async displayImageStack(imageIds, metadata = {}) {
        if (!this.isInitialized) {
            throw new Error('Viewer not initialized');
        }

        try {
            console.log('Displaying image stack:', imageIds.length, 'images');
            
            // Show loading message
            this.showMessage('Loading image stack...', 'loading');

            // Set the stack
            await this.viewport.setStack(imageIds);

            // Store current image IDs
            this.currentImageId = imageIds[0];

            // Render the viewport
            this.viewport.render();

            // Update image information display
            this.updateImageInfo({
                ...metadata,
                stackSize: imageIds.length,
                currentImage: 1
            });

            console.log('Image stack displayed successfully');

        } catch (error) {
            console.error('Error displaying image stack:', error);
            this.showError(`Failed to display image stack: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get the current viewport for tool integration
     * @returns {Object} Cornerstone viewport
     */
    getViewport() {
        return this.viewport;
    }

    /**
     * Reset viewport camera to default position
     */
    resetCamera() {
        if (!this.viewport) {
            console.warn('No viewport available for camera reset');
            return;
        }

        try {
            this.viewport.resetCamera();
            this.viewport.render();
            console.log('Camera reset successfully');
        } catch (error) {
            console.error('Error resetting camera:', error);
        }
    }

    /**
     * Set viewport properties
     * @param {Object} properties - Viewport properties
     */
    setViewportProperties(properties) {
        if (!this.viewport) {
            console.warn('No viewport available for setting properties');
            return;
        }

        try {
            this.viewport.setProperties(properties);
            this.viewport.render();
        } catch (error) {
            console.error('Error setting viewport properties:', error);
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
     * Update image information display
     * @param {Object} metadata - Image metadata
     */
    updateImageInfo(metadata) {
        try {
            // Update patient name
            const patientNameElement = document.getElementById('patient-name');
            if (patientNameElement) {
                patientNameElement.textContent = metadata.patientName || '-';
            }

            // Update study date
            const studyDateElement = document.getElementById('study-date');
            if (studyDateElement) {
                studyDateElement.textContent = metadata.studyDate || '-';
            }

            // Update modality
            const modalityElement = document.getElementById('modality');
            if (modalityElement) {
                modalityElement.textContent = metadata.modality || '-';
            }

            // Update dimensions
            const dimensionsElement = document.getElementById('dimensions');
            if (dimensionsElement) {
                let dimensionText = metadata.dimensions || '-';
                if (metadata.stackSize) {
                    dimensionText += ` (${metadata.stackSize} slices)`;
                }
                dimensionsElement.textContent = dimensionText;
            }

        } catch (error) {
            console.error('Error updating image info:', error);
        }
    }

    /**
     * Show message in viewport
     * @param {string} message - Message to display
     * @param {string} type - Message type (info, loading, error)
     */
    showMessage(message, type = 'info') {
        const container = document.getElementById(this.containerId);
        if (!container) return;

        // Remove existing messages
        const existingMessage = container.querySelector('.viewer-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        // Create message element
        const messageElement = document.createElement('div');
        messageElement.className = `viewer-message ${type}`;
        messageElement.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            color: #fff;
            background: rgba(0, 0, 0, 0.8);
            padding: 1rem 2rem;
            border-radius: 8px;
            text-align: center;
            z-index: 1000;
            font-size: 0.9rem;
        `;

        if (type === 'loading') {
            messageElement.innerHTML = `
                <div class="loading-spinner" style="margin: 0 auto 0.5rem; width: 20px; height: 20px;"></div>
                ${message}
            `;
        } else {
            messageElement.textContent = message;
        }

        container.appendChild(messageElement);

        // Auto-remove info messages after 3 seconds
        if (type === 'info') {
            setTimeout(() => {
                if (messageElement.parentNode) {
                    messageElement.remove();
                }
            }, 3000);
        }
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        this.showMessage(message, 'error');
        
        // Also update the image info panel
        this.updateImageInfo({
            patientName: 'Error',
            studyDate: '-',
            modality: '-',
            dimensions: '-'
        });
    }

    /**
     * Hide any visible messages
     */
    hideMessage() {
        const container = document.getElementById(this.containerId);
        if (!container) return;

        const message = container.querySelector('.viewer-message');
        if (message) {
            message.remove();
        }
    }

    /**
     * Resize viewport to fit container
     */
    resize() {
        if (!this.renderingEngine) {
            return;
        }

        try {
            // Get container dimensions
            const container = document.getElementById(this.containerId);
            if (!container) return;

            // Trigger resize
            this.renderingEngine.resize();
            
            // Re-render viewport
            if (this.viewport) {
                this.viewport.render();
            }

            console.log('Viewport resized');
        } catch (error) {
            console.error('Error resizing viewport:', error);
        }
    }

    /**
     * Destroy the viewer and cleanup resources
     */
    destroy() {
        try {
            if (this.renderingEngine) {
                // Disable viewport
                if (this.viewport) {
                    this.renderingEngine.disableElement(this.viewportId);
                }
                
                // Destroy rendering engine
                this.renderingEngine.destroy();
                this.renderingEngine = null;
            }

            this.viewport = null;
            this.currentImageId = null;
            this.isInitialized = false;

            // Clear container
            const container = document.getElementById(this.containerId);
            if (container) {
                container.innerHTML = '<div class="loading-message">Upload a DICOM file to begin viewing</div>';
            }

            console.log('Cornerstone viewer destroyed');
        } catch (error) {
            console.error('Error destroying viewer:', error);
        }
    }

    /**
     * Check if viewer is ready
     * @returns {boolean} True if viewer is initialized and ready
     */
    isReady() {
        return this.isInitialized && this.renderingEngine && this.viewport;
    }

    /**
     * Get current image information
     * @returns {Object} Current image information
     */
    getCurrentImageInfo() {
        if (!this.viewport || !this.currentImageId) {
            return null;
        }

        try {
            const properties = this.viewport.getProperties();
            return {
                imageId: this.currentImageId,
                properties: properties
            };
        } catch (error) {
            console.error('Error getting current image info:', error);
            return null;
        }
    }
}

export default CornerstoneViewer;