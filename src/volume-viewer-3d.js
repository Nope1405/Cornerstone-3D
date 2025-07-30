/**
 * Cornerstone3D Volume Viewer Module
 * Manages 3D volume rendering for medical imaging
 */

import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';
import { volumeLoader, setVolumesForViewports, CONSTANTS } from '@cornerstonejs/core';
import { Enums } from '@cornerstonejs/core';

const { ToolGroupManager, Enums: csToolsEnums } = cornerstoneTools;
const { MouseBindings } = csToolsEnums;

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
        this.toolGroupId = 'VOLUME_3D_TOOL_GROUP';
        this.toolGroup = null;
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

            // Create tool group for 3D viewport interactions
            this.setupToolGroup();
            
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
            // FIX: Disable context menu for better interaction
            viewportElement.oncontextmenu = () => false;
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

            // FIX: Add viewport to tool group for interaction
            this.toolGroup.addViewport(this.viewportId, this.renderingEngineId);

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
     * Setup tool group for 3D viewport interactions
     */
    setupToolGroup() {
        try {
            // Check if tool group already exists
            let existingToolGroup;
            try {
                existingToolGroup = ToolGroupManager.getToolGroup(this.toolGroupId);
                if (existingToolGroup) {
                    ToolGroupManager.destroyToolGroup(this.toolGroupId);
                }
            } catch (e) {
                // Tool group doesn't exist, which is fine
            }

            // Create new tool group
            this.toolGroup = ToolGroupManager.createToolGroup(this.toolGroupId);

            // Add tools for 3D interaction with proper configuration
            this.toolGroup.addTool(cornerstoneTools.TrackballRotateTool.toolName, {
                // FIX: Configure for unrestricted rotation
                configuration: {
                    // Allow rotation in all directions without constraints
                    rotateSpeed: 1.0,
                    // Remove any axis constraints
                    restrictRotation: false,
                    // Enable smooth rotation
                    enableRotationConstraints: false
                }
            });

            this.toolGroup.addTool(cornerstoneTools.ZoomTool.toolName);
            this.toolGroup.addTool(cornerstoneTools.PanTool.toolName);

            // FIX: Configure trackball rotation for full 360° rotation
            this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
                bindings: [
                    { 
                        mouseButton: MouseBindings.Primary, // Left click
                        modifierKey: undefined // No modifier key needed
                    },
                ],
            });

            // Configure zoom tool
            this.toolGroup.setToolActive(cornerstoneTools.ZoomTool.toolName, {
                bindings: [
                    { 
                        mouseButton: MouseBindings.Secondary // Right click
                    },
                    { 
                        mouseButton: MouseBindings.Wheel // Mouse wheel
                    },
                ],
            });

            // Configure pan tool
            this.toolGroup.setToolActive(cornerstoneTools.PanTool.toolName, {
                bindings: [
                    { 
                        mouseButton: MouseBindings.Auxiliary // Middle click
                    },
                    {
                        mouseButton: MouseBindings.Primary,
                        modifierKey: cornerstoneTools.Enums.KeyboardBindings.Shift // Shift + Left click
                    }
                ],
            });

            console.log('Tool group configured for 3D interactions with unrestricted rotation');

        } catch (error) {
            console.error('Error setting up tool group:', error);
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

            // Set initial properties with better 3D visualization
            this.viewport.setProperties({
                preset: 'CT-Bone'
            });

            // Setup camera for better 3D interaction
            this.setupInitialCamera();
            
            // FIX: Configure trackball rotation after volume is loaded
            this.configureTrackballRotation();

            // Render the viewport
            this.viewport.render();

            // Hide loading message and show success
            this.hideMessage();
            this.showMessage('3D Volume loaded - Drag to rotate in any direction', 'info');

            // Update volume information display
            this.updateVolumeInfo(metadata, imageIds.length);

            console.log('Volume displayed successfully with unrestricted rotation');

        } catch (error) {
            console.error('Error displaying volume:', error);
            this.hideMessage();
            this.showError(`Failed to display volume: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup initial camera for better 3D interaction
     */
    setupInitialCamera() {
        if (!this.viewport) return;

        try {
            console.log('Setting up initial camera for 3D interactions');
            
            // Get camera and set for better 3D viewing
            const camera = this.viewport.getCamera();
            
            // FIX: Set perspective projection for proper 3D rotation
            camera.parallelProjection = false;
            camera.viewAngle = 45; // Wider field of view for better depth perception
            
            // Position camera for oblique view to show 3D structure better
            const volume = cornerstone.cache.getVolume(this.volumeId);
            if (volume) {
                const { imageData } = volume;
                const bounds = imageData.getBounds();
                
                // Calculate center and diagonal
                const center = [
                    (bounds[0] + bounds[1]) / 2,
                    (bounds[2] + bounds[3]) / 2,
                    (bounds[4] + bounds[5]) / 2
                ];
                
                const diagonal = Math.sqrt(
                    Math.pow(bounds[1] - bounds[0], 2) +
                    Math.pow(bounds[3] - bounds[2], 2) +
                    Math.pow(bounds[5] - bounds[4], 2)
                );
                
                // FIX: Position camera for unrestricted rotation
                camera.focalPoint = center;
                camera.position = [
                    center[0] + diagonal * 0.8,
                    center[1] - diagonal * 0.8,
                    center[2] + diagonal * 0.8
                ];
                
                // FIX: Set viewUp to allow free rotation in all directions
                camera.viewUp = [0, 0, 1];
                
                // FIX: Set proper clipping range for full rotation visibility
                camera.clippingRange = [diagonal * 0.01, diagonal * 100];
                
                // FIX: Ensure no rotation constraints
                camera.useHorizontalViewTextureCoordinate = false;
                camera.useOffAxisProjection = false;
            }
            
            this.viewport.setCamera(camera);
            this.viewport.render();
            console.log('Initial camera setup completed for unrestricted 3D rotation');
            
        } catch (error) {
            console.error('Error setting up initial camera:', error);
        }
    }

    /**
     * Configure trackball rotation for unrestricted movement
     */
    configureTrackballRotation() {
        if (!this.toolGroup) return;

        try {
            const trackballTool = this.toolGroup.getToolInstance(cornerstoneTools.TrackballRotateTool.toolName);
            if (trackballTool) {
                // FIX: Configure for full 3D rotation
                trackballTool.configuration = {
                    ...trackballTool.configuration,
                    rotateSpeed: 1.0,
                    // Allow rotation around all axes
                    restrictToYaw: false,
                    restrictToPitch: false,
                    restrictToRoll: false,
                    // Enable smooth trackball rotation
                    enableRotationConstraints: false,
                    // Set rotation center to volume center
                    rotationCenterWorld: null // Will use volume center automatically
                };
                console.log('Trackball rotation configured for unrestricted movement');
            }
        } catch (error) {
            console.error('Error configuring trackball rotation:', error);
        }
    }

    /**
     * Enable/disable rotation with full configuration
     * @param {boolean} enabled - Whether rotation is enabled
     */
    setRotationEnabled(enabled) {
        if (!this.toolGroup) return;

        try {
            if (enabled) {
                this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
                    bindings: [{ 
                        mouseButton: MouseBindings.Primary,
                        modifierKey: undefined
                    }],
                });
                
                // Configure for unrestricted rotation
                this.configureTrackballRotation();
                
                console.log('3D rotation enabled with unrestricted movement');
            } else {
                this.toolGroup.setToolPassive(cornerstoneTools.TrackballRotateTool.toolName);
                console.log('3D rotation disabled');
            }
        } catch (error) {
            console.error('Error setting rotation state:', error);
        }
    }

    /**
     * Apply manual rotation around specific axis
     * @param {string} axis - Rotation axis ('x', 'y', 'z')
     * @param {number} degrees - Rotation degrees
     */
    rotateAroundAxis(axis, degrees) {
        if (!this.viewport) return;

        try {
            const camera = this.viewport.getCamera();
            
            // Convert degrees to radians
            const radians = (degrees * Math.PI) / 180;
            
            // Get current camera vectors
            const position = [...camera.position];
            const focalPoint = [...camera.focalPoint];
            const viewUp = [...camera.viewUp];
            
            // Calculate direction vector from focal point to camera
            const direction = [
                position[0] - focalPoint[0],
                position[1] - focalPoint[1],
                position[2] - focalPoint[2]
            ];
            
            // Apply rotation based on axis
            let newPosition, newViewUp;
            
            switch (axis.toLowerCase()) {
                case 'x':
                    // Rotate around X-axis
                    newPosition = [
                        position[0],
                        focalPoint[1] + direction[1] * Math.cos(radians) - direction[2] * Math.sin(radians),
                        focalPoint[2] + direction[1] * Math.sin(radians) + direction[2] * Math.cos(radians)
                    ];
                    newViewUp = [
                        viewUp[0],
                        viewUp[1] * Math.cos(radians) - viewUp[2] * Math.sin(radians),
                        viewUp[1] * Math.sin(radians) + viewUp[2] * Math.cos(radians)
                    ];
                    break;
                    
                case 'y':
                    // Rotate around Y-axis
                    newPosition = [
                        focalPoint[0] + direction[0] * Math.cos(radians) + direction[2] * Math.sin(radians),
                        position[1],
                        focalPoint[2] - direction[0] * Math.sin(radians) + direction[2] * Math.cos(radians)
                    ];
                    newViewUp = [
                        viewUp[0] * Math.cos(radians) + viewUp[2] * Math.sin(radians),
                        viewUp[1],
                        -viewUp[0] * Math.sin(radians) + viewUp[2] * Math.cos(radians)
                    ];
                    break;
                    
                case 'z':
                    // Rotate around Z-axis
                    newPosition = [
                        focalPoint[0] + direction[0] * Math.cos(radians) - direction[1] * Math.sin(radians),
                        focalPoint[1] + direction[0] * Math.sin(radians) + direction[1] * Math.cos(radians),
                        position[2]
                    ];
                    newViewUp = [
                        viewUp[0] * Math.cos(radians) - viewUp[1] * Math.sin(radians),
                        viewUp[0] * Math.sin(radians) + viewUp[1] * Math.cos(radians),
                        viewUp[2]
                    ];
                    break;
                    
                default:
                    console.warn('Invalid rotation axis:', axis);
                    return;
            }
            
            // Update camera
            camera.position = newPosition;
            camera.viewUp = newViewUp;
            
            this.viewport.setCamera(camera);
            this.viewport.render();
            
            console.log(`Rotated ${degrees}° around ${axis.toUpperCase()}-axis`);
            
        } catch (error) {
            console.error('Error applying manual rotation:', error);
        }
    }

    /**
     * Set camera to specific preset views
     * @param {string} view - Preset view ('anterior', 'posterior', 'left', 'right', 'superior', 'inferior')
     */
    setPresetView(view) {
        if (!this.viewport) return;

        try {
            const volume = cornerstone.cache.getVolume(this.volumeId);
            if (!volume) return;

            const { imageData } = volume;
            const bounds = imageData.getBounds();
            
            const center = [
                (bounds[0] + bounds[1]) / 2,
                (bounds[2] + bounds[3]) / 2,
                (bounds[4] + bounds[5]) / 2
            ];
            
            const diagonal = Math.sqrt(
                Math.pow(bounds[1] - bounds[0], 2) +
                Math.pow(bounds[3] - bounds[2], 2) +
                Math.pow(bounds[5] - bounds[4], 2)
            );
            
            const camera = this.viewport.getCamera();
            camera.focalPoint = center;
            
            // Set camera position based on preset view
            switch (view.toLowerCase()) {
                case 'anterior':
                    camera.position = [center[0], center[1] - diagonal, center[2]];
                    camera.viewUp = [0, 0, 1];
                    break;
                case 'posterior':
                    camera.position = [center[0], center[1] + diagonal, center[2]];
                    camera.viewUp = [0, 0, 1];
                    break;
                case 'left':
                    camera.position = [center[0] - diagonal, center[1], center[2]];
                    camera.viewUp = [0, 0, 1];
                    break;
                case 'right':
                    camera.position = [center[0] + diagonal, center[1], center[2]];
                    camera.viewUp = [0, 0, 1];
                    break;
                case 'superior':
                    camera.position = [center[0], center[1], center[2] + diagonal];
                    camera.viewUp = [0, 1, 0];
                    break;
                case 'inferior':
                    camera.position = [center[0], center[1], center[2] - diagonal];
                    camera.viewUp = [0, 1, 0];
                    break;
                default:
                    console.warn('Invalid preset view:', view);
                    return;
            }
            
            this.viewport.setCamera(camera);
            this.viewport.render();
            
            console.log('Set preset view:', view);
            
        } catch (error) {
            console.error('Error setting preset view:', error);
        }
    }

    /**
     * Enable/disable rotation
     * @param {boolean} enabled - Whether rotation is enabled
     */
    setRotationEnabled(enabled) {
        if (!this.toolGroup) return;

        try {
            if (enabled) {
                this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
                    bindings: [{ mouseButton: MouseBindings.Primary }],
                });
                console.log('3D rotation enabled');
            } else {
                this.toolGroup.setToolPassive(cornerstoneTools.TrackballRotateTool.toolName);
                console.log('3D rotation disabled');
            }
        } catch (error) {
            console.error('Error setting rotation state:', error);
        }
    }

    /**
     * Apply random rotation (for testing)
     */
    applyRandomRotation() {
        if (!this.viewport) return;

        try {
            // Apply random rotation to the viewport
            this.viewport.setViewPresentation({ 
                rotation: Math.random() * 360 
            });
            this.viewport.render();
            console.log('Applied random rotation');
        } catch (error) {
            console.error('Error applying rotation:', error);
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
            this.setupInitialCamera(); // Reapply our custom camera setup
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

        // Auto-remove info messages after 5 seconds (longer for instruction)
        if (type === 'info') {
            setTimeout(() => {
                if (messageElement.parentNode) {
                    messageElement.remove();
                }
            }, 5000);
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
            // Destroy tool group
            if (this.toolGroup) {
                try {
                    ToolGroupManager.destroyToolGroup(this.toolGroupId);
                } catch (e) {
                    console.log('Tool group already destroyed or not found');
                }
                this.toolGroup = null;
            }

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