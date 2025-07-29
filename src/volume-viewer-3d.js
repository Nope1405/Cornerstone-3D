/**
 * Cornerstone3D Volume Viewer Module
 * Manages 3D volume rendering for medical imaging
 */

import * as cornerstone from '@cornerstonejs/core';
import { volumeLoader } from '@cornerstonejs/core';
import { Enums } from '@cornerstonejs/core';

class VolumeViewer3D {
    constructor(containerId) {
        this.containerId = containerId;
        this.renderingEngine = null;
        this.viewport = null;
        this.viewportId = 'CT_VOLUME_3D';
        this.renderingEngineId = 'myVolumeRenderingEngine';
        this.volumeId = 'CT_VOLUME_ID';
        this.isInitialized = false;
        this.currentVolumeData = null;
    }

    /**
     * Initialize Cornerstone3D volume rendering engine and viewport
     */
    async initialize() {
        try {
            console.log('Initializing Cornerstone3D volume viewer...');
            
            // Initialize Cornerstone3D FIRST before creating rendering engine
            await cornerstone.init();
            console.log('Cornerstone3D core initialized');
            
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
            viewportElement.style.position = 'relative';
            container.appendChild(viewportElement);

            // Create rendering engine AFTER cornerstone.init()
            this.renderingEngine = new cornerstone.RenderingEngine(this.renderingEngineId);
            console.log('Rendering engine created');

            // FIX: Use correct viewport type for v3.31
            const viewportInput = {
                viewportId: this.viewportId,
                element: viewportElement,
                type: Enums.ViewportType.VOLUME_3D, // Changed to VOLUME_3D which supports volumes
            };

            // Enable the viewport
            this.renderingEngine.enableElement(viewportInput);
            console.log('Viewport enabled');

            // Get viewport reference
            this.viewport = this.renderingEngine.getViewport(this.viewportId);

            this.isInitialized = true;
            console.log('Cornerstone3D volume viewer initialized successfully');

            // Show ready message
            this.showMessage('3D Volume Viewer ready - Upload DICOM files to begin');

        } catch (error) {
            console.error('Error initializing Cornerstone3D volume viewer:', error);
            this.showError(`Failed to initialize 3D viewer: ${error.message}`);
            throw error;
        }
    }

    /**
     * Create and display a volume from multiple DICOM images
     * @param {Array} imageIds - Array of Cornerstone image IDs
     * @param {Object} metadata - Volume metadata
     */
    async displayVolume(imageIds, metadata = {}) {
        if (!this.isInitialized) {
            throw new Error('Volume viewer not initialized');
        }

        try {
            console.log('Creating volume from images:', imageIds.length);
            
            // Show loading message
            this.showMessage('Creating 3D volume...', 'loading');

            // Remove any existing volume first
            try {
                const volumeExists = cornerstone.cache.getVolume(this.volumeId);
                if (volumeExists) {
                    cornerstone.cache.removeVolumeLoadObject(this.volumeId);
                }
            } catch (e) {
                console.log('No existing volume to remove');
            }

            // Create volume using the volumeLoader
            const volume = await volumeLoader.createAndCacheVolumeFromImages(
                this.volumeId,
                imageIds
            );

            console.log('Volume created successfully:', volume);

            // Store current volume data
            this.currentVolumeData = {
                volume: volume,
                imageIds: imageIds,
                metadata: metadata
            };

            // FIX: Set the volume on the viewport using the correct API for ORTHOGRAPHIC viewport
            await this.viewport.setVolumes([
                {
                    volumeId: this.volumeId,
                    callback: this.setupVolumeProperties.bind(this)
                }
            ]);

            // Set viewport orientation for volume viewing
            this.viewport.setOrientation(Enums.OrientationAxis.CORONAL);

            // Render the viewport
            this.viewport.render();

            // Set up initial camera position for 3D viewing
            this.setupInitialCamera();

            // Hide loading message and show success
            this.hideMessage();
            this.showMessage('3D Volume loaded successfully!', 'info');

            // Update volume information display
            this.updateVolumeInfo(metadata, imageIds.length);

            console.log('Volume displayed successfully');

        } catch (error) {
            console.error('Error displaying volume:', error);
            this.hideMessage();
            this.showError(`Failed to display volume: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup volume properties for 3D rendering
     * @param {Object} param - Volume actor parameters
     */
    setupVolumeProperties({ volumeActor }) {
        console.log('Setting up volume properties...');
        
        try {
            // Get volume property
            const volumeProperty = volumeActor.getProperty();
            
            // Better opacity transfer function for medical imaging
            const opacityFunction = volumeProperty.getScalarOpacity(0);
            opacityFunction.removeAllPoints();
            
            // Soft tissue window values - more visible for 3D
            opacityFunction.addPoint(-1000, 0.0);  // Air
            opacityFunction.addPoint(-800, 0.0);   // Lung
            opacityFunction.addPoint(-300, 0.1);   // Fat
            opacityFunction.addPoint(-100, 0.2);   // Soft tissue
            opacityFunction.addPoint(100, 0.4);    // Muscle
            opacityFunction.addPoint(300, 0.6);    // Dense tissue
            opacityFunction.addPoint(1000, 0.8);   // Bone
            opacityFunction.addPoint(3000, 1.0);   // Very dense
            
            // Better color transfer function for CT - brighter for visibility
            const colorFunction = volumeProperty.getRGBTransferFunction(0);
            colorFunction.removeAllPoints();
            
            // Enhanced CT color mapping for better visibility
            colorFunction.addRGBPoint(-1000, 0.0, 0.0, 0.0);  // Black for air
            colorFunction.addRGBPoint(-800, 0.1, 0.1, 0.2);   // Dark blue for lung
            colorFunction.addRGBPoint(-300, 0.4, 0.4, 0.2);   // Brown for fat
            colorFunction.addRGBPoint(-100, 0.6, 0.4, 0.4);   // Pink for soft tissue
            colorFunction.addRGBPoint(100, 0.8, 0.6, 0.6);    // Light red for muscle
            colorFunction.addRGBPoint(300, 0.9, 0.8, 0.7);    // Light for dense tissue
            colorFunction.addRGBPoint(1000, 1.0, 1.0, 0.9);   // Yellow-white for bone
            colorFunction.addRGBPoint(3000, 1.0, 1.0, 1.0);   // Pure white for very dense

            // Set rendering mode to volume rendering
            const mapper = volumeActor.getMapper();
            if (mapper.setBlendModeToComposite) {
                mapper.setBlendModeToComposite();
            }
            
            console.log('Volume properties configured successfully');
            
        } catch (error) {
            console.error('Error setting up volume properties:', error);
        }
    }

    /**
     * Setup initial camera for 3D viewing
     */
    setupInitialCamera() {
        if (!this.viewport) return;

        try {
            // For ORTHOGRAPHIC viewport, we need to set it up differently
            console.log('Setting up initial camera for volume viewing');
            
            // Reset camera first
            this.viewport.resetCamera();
            
            // Set camera properties for better volume visualization
            const camera = this.viewport.getCamera();
            
            // Set parallel projection for orthographic view
            camera.parallelProjection = true;
            
            // Adjust camera position for better volume view
            const volume = cornerstone.cache.getVolume(this.volumeId);
            if (volume) {
                const { imageData } = volume;
                const bounds = imageData.getBounds();
                
                // Calculate center and size
                const center = [
                    (bounds[0] + bounds[1]) / 2,
                    (bounds[2] + bounds[3]) / 2,
                    (bounds[4] + bounds[5]) / 2
                ];
                
                // Set camera to look at the volume
                camera.focalPoint = center;
                camera.viewUp = [0, 0, 1];
                
                // Position camera to show the volume
                const maxDim = Math.max(
                    bounds[1] - bounds[0],
                    bounds[3] - bounds[2],
                    bounds[5] - bounds[4]
                );
                
                camera.position = [
                    center[0] + maxDim,
                    center[1] + maxDim,
                    center[2] + maxDim
                ];
                
                // Set parallel scale for orthographic projection
                camera.parallelScale = maxDim;
            }
            
            this.viewport.setCamera(camera);
            this.viewport.render();
            
            console.log('Initial camera setup completed');
            
        } catch (error) {
            console.error('Error setting up initial camera:', error);
            // Fallback to reset camera
            this.resetCamera();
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
            // Reset camera to show volume properly
            this.viewport.resetCamera();
            this.viewport.render();
            console.log('Camera reset successfully');
        } catch (error) {
            console.error('Error resetting camera:', error);
        }
    }

    /**
     * Set volume rendering mode
     * @param {string} mode - Rendering mode ('VR', 'MIP', 'MinIP')
     */
    setRenderingMode(mode) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for rendering mode change');
            return;
        }

        try {
            // Get volume actors
            const volumeActors = this.viewport.getActors();
            if (volumeActors.length > 0) {
                const volumeActor = volumeActors[0];
                const mapper = volumeActor.getMapper();
                
                // Set rendering mode based on selection
                if (mapper.setBlendModeToComposite) {
                    switch (mode) {
                        case 'VR':
                            mapper.setBlendModeToComposite();
                            break;
                        case 'MIP':
                            mapper.setBlendModeToMaximumIntensity();
                            break;
                        case 'MinIP':
                            mapper.setBlendModeToMinimumIntensity();
                            break;
                        default:
                            mapper.setBlendModeToComposite();
                    }
                    
                    this.viewport.render();
                    console.log('Rendering mode set to:', mode);
                    
                    // Update UI
                    const select = document.getElementById('rendering-mode');
                    if (select) {
                        select.value = mode;
                    }
                } else {
                    console.warn('Volume mapper does not support blend modes');
                }
            }
        } catch (error) {
            console.error('Error setting rendering mode:', error);
        }
    }

    /**
     * Update volume opacity
     * @param {number} opacity - Opacity value (0-1)
     */
    setVolumeOpacity(opacity) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for opacity change');
            return;
        }

        try {
            // Get the volume actor and update opacity
            const volumeActors = this.viewport.getActors();
            if (volumeActors.length > 0) {
                const volumeActor = volumeActors[0];
                const volumeProperty = volumeActor.getProperty();
                
                // Update scalar opacity with scaling factor
                const opacityFunction = volumeProperty.getScalarOpacity(0);
                opacityFunction.removeAllPoints();
                
                // Scale the opacity values for better visibility
                opacityFunction.addPoint(-1000, 0.0);
                opacityFunction.addPoint(-800, 0.0);
                opacityFunction.addPoint(-300, opacity * 0.1);
                opacityFunction.addPoint(-100, opacity * 0.2);
                opacityFunction.addPoint(100, opacity * 0.4);
                opacityFunction.addPoint(300, opacity * 0.6);
                opacityFunction.addPoint(1000, opacity * 0.8);
                opacityFunction.addPoint(3000, opacity);
                
                this.viewport.render();
                console.log('Volume opacity set to:', opacity);
            }
        } catch (error) {
            console.error('Error setting volume opacity:', error);
        }
    }

    /**
     * Update volume information display
     * @param {Object} metadata - Volume metadata
     * @param {number} sliceCount - Number of slices in volume
     */
    updateVolumeInfo(metadata, sliceCount) {
        try {
            // Update patient name
            const patientNameElement = document.getElementById('patient-name');
            if (patientNameElement) {
                patientNameElement.textContent = metadata.patientName || 'Unknown Patient';
            }

            // Update study date
            const studyDateElement = document.getElementById('study-date');
            if (studyDateElement) {
                studyDateElement.textContent = metadata.studyDate || 'Unknown Date';
            }

            // Update modality
            const modalityElement = document.getElementById('modality');
            if (modalityElement) {
                modalityElement.textContent = metadata.modality || 'CT';
            }

            // Update dimensions
            const dimensionsElement = document.getElementById('dimensions');
            if (dimensionsElement) {
                let dimensionText = metadata.dimensions || 'Unknown';
                if (sliceCount) {
                    dimensionText += ` (${sliceCount} slices)`;
                }
                dimensionsElement.textContent = dimensionText;
            }

            console.log('Volume information updated');

        } catch (error) {
            console.error('Error updating volume info:', error);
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
            pointer-events: none;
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
        
        // Also update the volume info panel
        this.updateVolumeInfo({
            patientName: 'Error',
            studyDate: '-',
            modality: '-',
            dimensions: '-'
        }, 0);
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

            console.log('Volume viewport resized');
        } catch (error) {
            console.error('Error resizing volume viewport:', error);
        }
    }

    /**
     * Destroy the viewer and cleanup resources
     */
    destroy() {
        try {
            // Remove volume from cache
            if (this.volumeId) {
                try {
                    cornerstone.cache.removeVolumeLoadObject(this.volumeId);
                } catch (e) {
                    console.log('Volume already removed or not found');
                }
            }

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
            this.currentVolumeData = null;
            this.isInitialized = false;

            // Clear container
            const container = document.getElementById(this.containerId);
            if (container) {
                container.innerHTML = '<div class="loading-message">Upload DICOM files to begin 3D viewing</div>';
            }

            console.log('Cornerstone volume viewer destroyed');
        } catch (error) {
            console.error('Error destroying volume viewer:', error);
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
     * Get current volume information
     * @returns {Object} Current volume information
     */
    getCurrentVolumeInfo() {
        if (!this.viewport || !this.currentVolumeData) {
            return null;
        }

        try {
            const properties = this.viewport.getProperties();
            return {
                volumeId: this.volumeId,
                imageCount: this.currentVolumeData.imageIds.length,
                metadata: this.currentVolumeData.metadata,
                properties: properties
            };
        } catch (error) {
            console.error('Error getting current volume info:', error);
            return null;
        }
    }
}

export default VolumeViewer3D;