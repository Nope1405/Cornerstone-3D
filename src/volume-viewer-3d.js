/**
 * Cornerstone3D Volume Viewer Module
 * Manages 3D volume rendering for medical imaging
 */

import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';
import { volumeLoader, setVolumesForViewports, CONSTANTS } from '@cornerstonejs/core';
import { Enums } from '@cornerstonejs/core';

class VolumeViewer3D {
    constructor(containerId) {
        this.containerId = containerId;
        this.renderingEngine = null;
        this.viewport = null;
        this.viewportId = 'CT_VOLUME_3D';
        this.renderingEngineId = 'myVolumeRenderingEngine';
        this.volumeName = 'CT_VOLUME_ID';
        this.volumeLoaderScheme = 'cornerstoneStreamingImageVolume';
        this.volumeId = `${this.volumeLoaderScheme}:${this.volumeName}`;
        this.isInitialized = false;
        this.currentVolumeData = null;
    }

    /**
     * Initialize Cornerstone3D volume rendering engine and viewport
     */
    async initialize() {
        try {
            console.log('Initializing Cornerstone3D volume viewer...');
            
            // Initialize Cornerstone3D and Tools
            await cornerstone.init();
            await cornerstoneTools.init();
            console.log('Cornerstone3D core and tools initialized');
            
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

            // Create rendering engine
            this.renderingEngine = new cornerstone.RenderingEngine(this.renderingEngineId);
            console.log('Rendering engine created');

            // Create viewport input configuration
            const viewportInputArray = [{
                viewportId: this.viewportId,
                type: Enums.ViewportType.VOLUME_3D,
                element: viewportElement,
                defaultOptions: {
                    orientation: Enums.OrientationAxis.CORONAL,
                    background: CONSTANTS.BACKGROUND_COLORS.slicer3D || [0.2, 0.3, 0.4],
                },
            }];

            // Set viewports
            this.renderingEngine.setViewports(viewportInputArray);
            console.log('Viewport configured');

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
                const existingVolume = cornerstone.cache.getVolume(this.volumeId);
                if (existingVolume) {
                    cornerstone.cache.removeVolumeLoadObject(this.volumeId);
                }
            } catch (e) {
                console.log('No existing volume to remove');
            }

            // Create volume using the proper volumeLoader method
            const volume = await volumeLoader.createAndCacheVolume(this.volumeId, {
                imageIds,
            });

            console.log('Volume created successfully:', volume);

            // Load the volume
            await volume.load();
            console.log('Volume loaded');

            // Store current volume data
            this.currentVolumeData = {
                volume: volume,
                imageIds: imageIds,
                metadata: metadata
            };

            // Set volumes for viewports using the proper API
            await setVolumesForViewports(
                this.renderingEngine,
                [{ volumeId: this.volumeId }],
                [this.viewportId]
            );

            console.log('Volume set on viewport');

            // Set initial properties
            this.viewport.setProperties({
                preset: 'CT-Bone'
            });

            // Render the viewport
            this.viewport.render();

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
                if (mapper) {
                    switch (mode) {
                        case 'VR':
                            if (mapper.setBlendModeToComposite) {
                                mapper.setBlendModeToComposite();
                            }
                            break;
                        case 'MIP':
                            if (mapper.setBlendModeToMaximumIntensity) {
                                mapper.setBlendModeToMaximumIntensity();
                            }
                            break;
                        case 'MinIP':
                            if (mapper.setBlendModeToMinimumIntensity) {
                                mapper.setBlendModeToMinimumIntensity();
                            }
                            break;
                        default:
                            if (mapper.setBlendModeToComposite) {
                                mapper.setBlendModeToComposite();
                            }
                    }
                    
                    this.viewport.render();
                    console.log('Rendering mode set to:', mode);
                    
                    // Update UI
                    const select = document.getElementById('rendering-mode');
                    if (select) {
                        select.value = mode;
                    }
                } else {
                    console.warn('Volume mapper not available');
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
                
                // Scale the opacity values based on input
                const scale = opacity;
                opacityFunction.addPoint(-3024, 0.0);
                opacityFunction.addPoint(-1000, 0.0);
                opacityFunction.addPoint(-500, 0.0);
                opacityFunction.addPoint(-200, scale * 0.1);
                opacityFunction.addPoint(-50, scale * 0.3);
                opacityFunction.addPoint(150, scale * 0.6);
                opacityFunction.addPoint(500, scale * 0.8);
                opacityFunction.addPoint(1500, scale * 1.0);
                opacityFunction.addPoint(3071, scale * 1.0);
                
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