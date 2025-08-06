/**
 * Cornerstone3D Volume Viewer Module
 * Manages 3D volume rendering for medical imaging
 */

import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';
import { volumeLoader, setVolumesForViewports, CONSTANTS } from '@cornerstonejs/core';
import { Enums } from '@cornerstonejs/core';
import {
    TrackballRotateTool,
    PanTool,
    ZoomTool,
} from '@cornerstonejs/tools';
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
        this.custom3DMeasurementTool = null;
    }   

    /**
     * Initialize Cornerstone3D volume rendering engine and viewport
     */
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

        // Register tools BEFORE creating tool group
        this.registerTools();
        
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

        // Add viewport to tool group for interaction
        this.toolGroup.addViewport(this.viewportId, this.renderingEngineId);
        viewportElement.addEventListener(csToolsEnums.Events.ANNOTATION_ADDED, () => {
                this.renderingEngine.renderViewports([this.viewportId]);
            });
        // Configure trackball rotation for unrestricted movement
        this.configureTrackballRotation();
        this.initializeMeasurementTools();
        // Initialize custom 3D measurement tool
        this.custom3DMeasurementTool = new Custom3DMeasurementTool(
        this.viewport, 
        this.renderingEngine
        );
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
registerTools() {
    try {
        // Register tools with Cornerstone Tools
        cornerstoneTools.addTool(cornerstoneTools.TrackballRotateTool);
        cornerstoneTools.addTool(cornerstoneTools.PanTool);
        cornerstoneTools.addTool(cornerstoneTools.ZoomTool);
        
        console.log('All tools registered successfully');
    } catch (error) {
        console.error('Error registering tools:', error);
        throw error;
    }
}


    /**
 * Setup tool group for 3D viewport interactions.
 * This function adds all tools to the group and sets up their initial states.
 */
/**
 * Setup tool group for 3D viewport interactions.
 * Tools must be registered before calling this method.
 */
setupToolGroup() {
    try {
        // Destroy existing tool group if it exists
        try {
            ToolGroupManager.destroyToolGroup(this.toolGroupId);
        } catch (e) {
            console.log('No existing tool group to destroy');
        }
        
        // Create new tool group
        this.toolGroup = ToolGroupManager.createToolGroup(this.toolGroupId);
        console.log('Tool group created:', this.toolGroupId);

        // Add tools to the group
        this.toolGroup.addTool(cornerstoneTools.TrackballRotateTool.toolName);
        this.toolGroup.addTool(cornerstoneTools.PanTool.toolName);
        this.toolGroup.addTool(cornerstoneTools.ZoomTool.toolName);
        
        console.log('Tools added to group');

        // Set initial tool states
        this.toolGroup.setToolActive(cornerstoneTools.ZoomTool.toolName, {
            bindings: [{ mouseButton: MouseBindings.Wheel }],
        });

        this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
            bindings: [{ mouseButton: MouseBindings.Primary }],
        });

        this.toolGroup.setToolPassive(cornerstoneTools.PanTool.toolName);

        console.log('Tool group configured successfully with initial states');
    } catch (error) {
        console.error('Error setting up tool group:', error);
        throw error;
    }
}
 setLengthToolActive(active) {
        if (!this.custom3DMeasurementTool) {
            console.warn('Custom measurement tool not initialized');
            return false;
        }

        try {
            if (active) {
                // Deactivate other tools first
                this.toolGroup.setToolPassive(cornerstoneTools.TrackballRotateTool.toolName);
                
                // Keep zoom active
                this.toolGroup.setToolActive(cornerstoneTools.ZoomTool.toolName, {
                    bindings: [{ mouseButton: cornerstoneTools.Enums.MouseBindings.Wheel }],
                });
                
                // Activate custom measurement tool
                this.custom3DMeasurementTool.activate();
                
                console.log('Custom 3D measurement tool activated');
                return true;
                
            } else {
                // Deactivate custom measurement tool
                this.custom3DMeasurementTool.deactivate();
                
                // Reactivate rotation tool
                this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
                    bindings: [{ mouseButton: cornerstoneTools.Enums.MouseBindings.Primary }],
                });
                
                console.log('Custom 3D measurement tool deactivated');
                return true;
            }
            
        } catch (error) {
            console.error('Error setting measurement tool state:', error);
            return false;
        }
    }
clearAllMeasurements() {
        if (!this.custom3DMeasurementTool) {
            console.warn('Custom measurement tool not available');
            return false;
        }

        try {
            this.custom3DMeasurementTool.clearAll();
            console.log('All measurements cleared from 3D viewport');
            return true;
            
        } catch (error) {
            console.error('Error clearing measurements:', error);
            return false;
        }
    }

    getAllMeasurements() {
        if (!this.custom3DMeasurementTool) {
            console.warn('Custom measurement tool not available');
            return [];
        }

        try {
            const measurements = this.custom3DMeasurementTool.getAllMeasurements();
            console.log(`Found ${measurements.length} measurements in 3D viewport`);
            return measurements;
            
        } catch (error) {
            console.error('Error getting measurements:', error);
            return [];
        }
    }

    exportMeasurementsToJSON() {
        try {
            const measurements = this.getAllMeasurements();
            const volumeInfo = this.getCurrentVolumeInfo();
            
            const exportData = {
                timestamp: new Date().toISOString(),
                volumeId: this.volumeId,
                viewportId: this.viewportId,
                volumeMetadata: volumeInfo?.metadata || {},
                totalMeasurements: measurements.length,
                measurements: measurements
            };
            
            return JSON.stringify(exportData, null, 2);
            
        } catch (error) {
            console.error('Error exporting measurements:', error);
            return null;
        }
    }

    /**
     * Sets the active tool for the primary mouse button (left-click).
     * @param {string} toolName - The name of the tool to activate (e.g., 'TrackballRotate', 'Pan', 'Zoom').
     */
    /**
 * Sets the active tool for the primary mouse button (left-click).
 * @param {string} toolName - The name of the tool to activate (e.g., 'TrackballRotate', 'Pan', 'Zoom').
 */
setActiveTool(toolName) {
    if (!this.toolGroup) {
        console.warn('Tool group not initialized');
        return;
    }

    try {
        const { TrackballRotateTool, PanTool, ZoomTool } = cornerstoneTools;
        const { MouseBindings } = cornerstoneTools.Enums;

        // Map logical name to actual tool name
        const toolMap = {
            TrackballRotate: TrackballRotateTool.toolName,
            Pan: PanTool.toolName,
            Zoom: ZoomTool.toolName,
        };

        const actualToolName = toolMap[toolName];
        
        if (!actualToolName) {
            console.warn('Invalid tool name:', toolName);
            return;
        }

        // Set all tools to passive first (except wheel zoom which stays active)
        this.toolGroup.setToolPassive(TrackballRotateTool.toolName);
        this.toolGroup.setToolPassive(PanTool.toolName);
        this.toolGroup.setToolPassive(ZoomTool.toolName);

        // Reactivate wheel zoom
        this.toolGroup.setToolActive(ZoomTool.toolName, {
            bindings: [{ mouseButton: MouseBindings.Wheel }],
        });

        // Activate the selected tool for primary mouse button
        this.toolGroup.setToolActive(actualToolName, {
            bindings: [{ mouseButton: MouseBindings.Primary }],
        });

        console.log(`Active tool set to: ${toolName} (${actualToolName})`);
    } catch (error) {
        console.error('Error setting active tool:', error);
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
            this.showMessage('Creating 3D volume...', 'loading');

            const existingVolume = cornerstone.cache.getVolume(this.volumeId);
            if (existingVolume) {
                cornerstone.cache.removeVolumeLoadObject(this.volumeId);
            }

            const volume = await volumeLoader.createAndCacheVolume(this.volumeId, {
                imageIds,
            });
            console.log('Volume created successfully:', volume);
            
            await volume.load();
            console.log('Volume loaded');

            this.currentVolumeData = {
                volume: volume,
                imageIds: imageIds,
                metadata: metadata
            };

            await setVolumesForViewports(
                this.renderingEngine,
                [{ volumeId: this.volumeId }],
                [this.viewportId]
            );
            console.log('Volume set on viewport');

            this.viewport.setProperties({ preset: 'CT-Bone' });
            this.setupInitialCamera();
            this.viewport.render();
            this.hideMessage();
            this.showMessage('3D Volume loaded - Drag to rotate in any direction', 'info');
            this.updateVolumeInfo(metadata, imageIds.length);
            console.log('Volume displayed successfully');

        } catch (error) {
            console.error('Error displaying volume:', error);
            this.hideMessage();
            this.showError(`Failed to display volume: ${error.message}`);
            throw error;
        }
    }
    
    // ... (các hàm khác như setupInitialCamera, displayVolume, v.v. giữ nguyên không đổi) ...
    // --- BẠN KHÔNG CẦN THAY ĐỔI CÁC HÀM BÊN DƯỚI ---

    /**
     * Setup initial camera for better 3D interaction
     */
    setupInitialCamera() {
        if (!this.viewport) return;
        try {
            const camera = this.viewport.getCamera();
            camera.parallelProjection = true;
            camera.viewAngle = 45;
            const volume = cornerstone.cache.getVolume(this.volumeId);
            if (volume) {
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
                camera.focalPoint = center;
                camera.position = [
                    center[0] + diagonal * 0.8,
                    center[1] - diagonal * 0.8,
                    center[2] + diagonal * 0.8
                ];
                camera.viewUp = [0, 0, 1];
                camera.clippingRange = [diagonal * 0.01, diagonal * 100];
            }
            this.viewport.setCamera(camera);
            this.viewport.render();
        } catch (error) {
            console.error('Error setting up initial camera:', error);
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
            this.setupInitialCamera();
            this.viewport.render();
            console.log('Camera reset successfully');
        } catch (error) {
            console.error('Error resetting camera:', error);
        }
    }

    /**
     * Configure trackball rotation for unrestricted movement
     */
    configureTrackballRotation() {
       if (!this.toolGroup) return;

    try {
        // Đơn giản hóa configuration
        this.toolGroup.setToolConfiguration(cornerstoneTools.TrackballRotateTool.toolName, {
            rotateSpeed: 1.0
        });
        
        console.log('Trackball rotation configured');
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
                // In the handleKeyboardShortcuts method

                case 'o': 
                      e.preventDefault(); 
                        document.getElementById('opacity-tool')?.click(); 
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
     * Apply 3D preset with color points and window level
     * @param {Object} preset - Preset configuration with colorPoints, windowLevel, and opacity
     */
    apply3DPreset(preset) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for preset application');
            return;
        }

        try {
            // 1. Apply window level first
            if (preset.windowLevel) {
                this.setWindowLevel(preset.windowLevel.width, preset.windowLevel.center);
            }

            // 2. Apply RGB color mapping using scalar values
            if (preset.colorPoints && preset.colorPoints.length > 0) {
                this.setRGBTransferFunction(preset.colorPoints);
            }

            // Apply global opacity if specified
            if (preset.opacity !== undefined) {
                this.setVolumeOpacity(preset.opacity);
            }

            // Render the changes
            //this.viewport.render();
            
            console.log(`Applied 3D preset: ${preset.name}`);
            
        } catch (error) {
            console.error('Error applying 3D preset:', error);
        }
    }

    /**
     * Apply custom preset using Cornerstone3D's volume properties
     * @param {Object} preset - Custom preset configuration
     */
    applyCustomPreset(preset) {
        try {
            // Build transfer function points for Cornerstone3D
            let transferFunctionPoints = [];
            
            if (preset.colorPoints && preset.colorPoints.length > 0) {
                preset.colorPoints.forEach(point => {
                    const { position, color } = point;
                    // Convert position (0-1) to HU values (assuming CT data range)
                    const huValue = (position - 0.5) * 4000; // -2000 to +2000 HU range
                    
                    transferFunctionPoints.push({
                        value: huValue,
                        opacity: color[3] || 0.1,
                        color: [color[0], color[1], color[2]]
                    });
                });
            }

            // Apply the custom transfer function
            if (transferFunctionPoints.length > 0) {
                this.viewport.setProperties({
                    transferFunctionPoints: transferFunctionPoints
                });
            }

        } catch (error) {
            console.error('Error applying custom preset:', error);
        }
    }

    /**
     * Update volume opacity using Cornerstone3D API
     * @param {number} opacity - Opacity value (0-1)
     */
    setVolumeOpacity(opacity) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for opacity change');
            return;
        }

        try {
            // Use Cornerstone3D's volume properties API
            const volumeId = this.volumeId;
        const volume = cornerstone.cache.getVolume(volumeId);
        
        if (volume) {
            // Cập nhật volume properties trực tiếp
            this.viewport.setProperties({
                [volumeId]: {
                    voiRange: this.viewport.getProperties()?.voiRange || { lower: -1000, upper: 1000 },
                    globalOpacityMultiplier: opacity
                }
            });
            
            this.viewport.render();
            console.log('Volume opacity set to:', opacity);
            
            // Update opacity display if exists
            const opacityDisplay = document.getElementById('opacity-value');
            if (opacityDisplay) {
                opacityDisplay.textContent = Math.round(opacity * 100) + '%';
            }
        }
        } catch (error) {
        console.error('Error setting volume opacity:', error);
    }
}


    /**
     * Apply opacity preset
     * @param {string} presetName - Name of the opacity preset
     */
    applyOpacityPreset(presetName) {
        const opacityPresets = {
            'default': 0.5,
            'bone': 0.7,
            'soft': 0.4,
            'lung': 0.3,
            'vessel': 0.8,
            'transparent': 0.2,
            'opaque': 0.9
        };

        const opacity = opacityPresets[presetName];
        if (opacity !== undefined) {
            this.setVolumeOpacity(opacity);
            
            // Update slider if exists
            const opacitySlider = document.getElementById('opacity-slider');
            if (opacitySlider) {
                opacitySlider.value = opacity;
            }
        }
    }

    /**
     * Set tissue-specific opacities using Cornerstone3D approach
     * @param {Object} tissueOpacities - Object with tissue types and their opacity values
     */
    setTissueOpacities(tissueOpacities) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for tissue opacity adjustment');
            return;
        }

        try {
            // Define HU ranges for different tissues
            const tissueRanges = {
                bone: { min: 200, max: 2000 },
                softtissue: { min: -100, max: 200 },
                lung: { min: -1000, max: -100 },
                vessel: { min: 100, max: 400 }
            };
            
            // Build transfer function points for tissue-specific opacities
            let transferFunctionPoints = [];
            
            Object.entries(tissueOpacities).forEach(([tissue, opacity]) => {
                const range = tissueRanges[tissue];
                if (range) {
                    // Add points at range boundaries
                    transferFunctionPoints.push({
                        value: range.min,
                        opacity: opacity,
                        color: this.getTissueColor(tissue)
                    });
                    transferFunctionPoints.push({
                        value: range.max,
                        opacity: opacity,
                        color: this.getTissueColor(tissue)
                    });
                }
            });
            
            // Apply the tissue-specific transfer function
            if (transferFunctionPoints.length > 0) {
                this.viewport.setProperties({
                    transferFunctionPoints: transferFunctionPoints
                });
                this.viewport.render();
            }
            
            console.log('Applied tissue-specific opacities:', tissueOpacities);
            
        } catch (error) {
            console.error('Error setting tissue opacities:', error);
        }
    }

    /**
     * Get default color for tissue type
     * @param {string} tissue - Tissue type
     * @returns {Array} RGB color array
     */
    getTissueColor(tissue) {
        const tissueColors = {
            bone: [1.0, 0.9, 0.8],
            softtissue: [0.9, 0.7, 0.6],
            lung: [0.4, 0.6, 0.8],
            vessel: [0.8, 0.2, 0.2]
        };
        
        return tissueColors[tissue] || [1.0, 1.0, 1.0];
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

    /**
     * Set window level (width and center)
     * @param {number} width - Window width
     * @param {number} center - Window center
     */
    setWindowLevel(width, center) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for window level adjustment');
            return;
        }

        try {

            // Lấy actors từ viewport
            const actors = this.viewport.getActors();
            if (actors && actors.length > 0) {
                const volumeActor = actors[0]; // Lấy volume actor đầu tiên
                console.log('Volume actor found:', volumeActor);
                if (volumeActor && volumeActor.actor) {
                    console.log('Setting window level on volume actor:', volumeActor);
                    const property = volumeActor.actor.getProperty();

                    // Truy cập ScalarOpacity transfer function theo VTK
                    const scalarOpacity = property.getScalarOpacity(0);
                    
                    // Xóa tất cả các điểm cũ
                    scalarOpacity.removeAllPoints();
                    
                    // Thêm các điểm mới cho window level
                    const windowMin = center - width / 2;
                    const windowMax = center + width / 2;
                    
                    // Tạo gradient opacity dựa trên window level
                    scalarOpacity.addPoint(windowMin, 0.0);                // Bắt đầu window
                    scalarOpacity.addPoint(windowMax, 1.0);                // Kết thúc window
                    
                    // Cập nhật lại opacity
                    property.setScalarOpacity(0, scalarOpacity);

                    this.viewport.render();
                    
                    console.log(`Window level: Width=${width}, Center=${center}`);
                    
                }
            }
            
            
        } catch (error) {
            console.error('Error setting window level:', error);
        }
    }

     /**
     * Set RGB transfer function (color mapping)
     * @param {Array} colorPoints - Array of {value, r, g, b} points
     */
    setRGBTransferFunction(colorPoints) {
        if (!this.viewport || !this.currentVolumeData) {
            console.warn('No volume available for color adjustment');
            return;
        }

        try {
            const actors = this.viewport.getActors();
            if (actors && actors.length > 0) {
                const volumeActor = actors[0];
                
                if (volumeActor && volumeActor.actor) {
                    const property = volumeActor.actor.getProperty();

                    if (property && property.getRGBTransferFunction) {
                        const rgbTransferFunction = property.getRGBTransferFunction(0);
                        
                        // Xóa tất cả các điểm cũ
                        rgbTransferFunction.removeAllPoints();
                        
                        // Thêm các điểm màu mới với scalar values
                        colorPoints.forEach(point => {
                            rgbTransferFunction.addRGBPoint(
                                point.value,        // Scalar value (HU)
                                point.color[0],     // Red
                                point.color[1],     // Green
                                point.color[2]      // Blue
                            );
                        });
                        
                        this.viewport.render();
                        console.log('RGB transfer function applied:', colorPoints);
                    }
                }
            }
        } catch (error) {
            console.error('Error setting RGB transfer function:', error);
        }
    }


    /**
     * Get current window level settings
     * @returns {Object} Current window level {width, center}
     */
    getWindowLevel() {
        if (!this.viewport || !this.currentVolumeData) {
            return { width: 400, center: 50 };
        }

        try {
            const properties = this.viewport.getProperties();
            if (properties.voiRange) {
                const { lower, upper } = properties.voiRange;
                const width = upper - lower;
                const center = lower + width / 2;
                return { width, center };
            }
        } catch (error) {
            console.error('Error getting window level:', error);
        }

        return { width: 400, center: 50 };
    }

    /**
     * Apply window level preset
     * @param {string} presetName - Preset name
     */
    applyWindowLevelPreset(presetName) {
        const presets = {
            'bone': { width: 2000, center: 300 },
            'soft-tissue': { width: 400, center: 50 },
            'lung': { width: 1500, center: -600 },
            'brain': { width: 100, center: 50 },
            'liver': { width: 150, center: 30 },
            'mediastinum': { width: 350, center: 50 },
            'abdomen': { width: 400, center: 60 },
            'spine': { width: 400, center: 50 },
            'angio': { width: 600, center: 100 }
        };

        const preset = presets[presetName];
        if (preset) {
            this.setWindowLevel(preset.width, preset.center);
        }
    }
    /**
 * Initialize measurement tools for 3D volume
 */
initializeMeasurementTools() {
    try {
        // Import Length tool from Cornerstone Tools
        const { LengthTool } = cornerstoneTools;
        
        // Add Length tool to available tools
        cornerstoneTools.addTool(LengthTool);
        
        // Add Length tool to the tool group
        this.toolGroup.addTool(LengthTool.toolName);
        
        // Set it as passive initially
        this.toolGroup.setToolPassive(LengthTool.toolName);
        
        console.log('Measurement tools initialized');
        
    } catch (error) {
        console.error('Error initializing measurement tools:', error);
    }
}

/**
 * Enable/disable length measurement tool
 * @param {boolean} enabled - Whether length measurement is enabled
 */
setLengthMeasurementEnabled(enabled) {
    if (!this.toolGroup) {
        console.warn('Tool group not initialized');
        return;
    }

    try {
        const { LengthTool } = cornerstoneTools;
        const { MouseBindings } = cornerstoneTools.Enums;

        if (enabled) {
            // Set all other tools to passive
            this.toolGroup.setToolPassive(cornerstoneTools.TrackballRotateTool.toolName);
            this.toolGroup.setToolPassive(cornerstoneTools.PanTool.toolName);
            
            // Keep zoom on wheel
            this.toolGroup.setToolActive(cornerstoneTools.ZoomTool.toolName, {
                bindings: [{ mouseButton: MouseBindings.Wheel }],
            });
            
            // Activate Length tool for primary mouse button
            this.toolGroup.setToolActive(LengthTool.toolName, {
                bindings: [{ mouseButton: MouseBindings.Primary }],
            });
            
            console.log('Length measurement tool enabled');
            
        } else {
            // Disable length tool and return to rotation
            this.toolGroup.setToolPassive(LengthTool.toolName);
            
            // Re-enable rotation as default
            this.toolGroup.setToolActive(cornerstoneTools.TrackballRotateTool.toolName, {
                bindings: [{ mouseButton: MouseBindings.Primary }],
            });
            
            console.log('Length measurement tool disabled');
        }
        
    } catch (error) {
        console.error('Error setting length measurement state:', error);
    }
}

/**
 * Clear all measurements from viewport
 */
clearMeasurements() {
    if (!this.viewport) {
        console.warn('No viewport available for clearing measurements');
        return;
    }

    try {
        // Get annotation manager
        const { annotation } = cornerstoneTools;
        
        // Remove all annotations for this viewport
        annotation.state.removeAllAnnotations();
        
        // Re-render viewport to reflect changes
        this.viewport.render();
        
        console.log('All measurements cleared');
        
    } catch (error) {
        console.error('Error clearing measurements:', error);
    }
}

/**
 * Get all current measurements
 * @returns {Array} Array of measurement data
 */
getMeasurements() {
    if (!this.viewport) {
        console.warn('No viewport available');
        return [];
    }

    try {
        const { annotation } = cornerstoneTools;
        const { LengthTool } = cornerstoneTools;
        
        // Get all length annotations for this viewport
        const annotations = annotation.state.getAnnotations(LengthTool.toolName, this.viewportId);
        
        // Extract measurement data
        const measurements = annotations.map((annotation, index) => {
            const { data } = annotation;
            return {
                id: index + 1,
                length: data.cachedStats?.length || 0,
                unit: 'mm',
                points: data.handles?.points || []
            };
        });
        
        return measurements;
        
    } catch (error) {
        console.error('Error getting measurements:', error);
        return [];
    }
}

/**
 * Export measurements to JSON
 * @returns {string} JSON string of measurements
 */
exportMeasurements() {
    try {
        const measurements = this.getMeasurements();
        const exportData = {
            volumeId: this.volumeId,
            timestamp: new Date().toISOString(),
            measurements: measurements,
            metadata: this.currentVolumeData?.metadata || {}
        };
        
        return JSON.stringify(exportData, null, 2);
        
    } catch (error) {
        console.error('Error exporting measurements:', error);
        return null;
    }
}

}

export default VolumeViewer3D;
// Thêm bên dưới:

// Thay thế class Custom3DMeasurementTool trong volume-viewer-3d.js

// Thay thế class Custom3DMeasurementTool trong volume-viewer-3d.js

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
        const worldPos = this.getWorldPositionFromEvent(event);
        if (!worldPos) return;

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

    // FIX: Improved world position picking
    getWorldPositionFromEvent(event) {
        try {
            const canvas = this.viewport.getCanvas();
            const renderer = this.viewport.getRenderer();
            
            if (!canvas || !renderer) return null;

            const rect = canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;

            // Convert to normalized device coordinates
            const normalizedX = (2.0 * x / canvas.clientWidth) - 1.0;
            const normalizedY = 1.0 - (2.0 * y / canvas.clientHeight);

            // Get camera for ray casting
            const camera = this.viewport.getCamera();
            if (!camera) return null;

            // Calculate world position using camera projection
            const worldPos = this.screenToWorldWithCamera(normalizedX, normalizedY, camera);
            
            console.log('Picked world position:', worldPos);
            return worldPos;

        } catch (error) {
            console.error('Error picking world position:', error);
            return null;
        }
    }

    // FIX: Better screen to world conversion using Cornerstone3D camera
    screenToWorldWithCamera(normalizedX, normalizedY, camera) {
        try {
            // Cornerstone3D camera properties
            const position = camera.position || [0, 0, 100];
            const focalPoint = camera.focalPoint || [0, 0, 0];
            const viewUp = camera.viewUp || [0, 1, 0];
            
            console.log('Camera properties:', { position, focalPoint, viewUp });
            
            // Calculate camera coordinate system
            const forward = [
                focalPoint[0] - position[0],
                focalPoint[1] - position[1],
                focalPoint[2] - position[2]
            ];
            
            // Normalize forward vector
            const forwardLength = Math.sqrt(forward[0]**2 + forward[1]**2 + forward[2]**2);
            if (forwardLength === 0) return null;
            
            forward[0] /= forwardLength;
            forward[1] /= forwardLength;
            forward[2] /= forwardLength;
            
            // Calculate right vector (cross product of forward and up)
            const right = [
                forward[1] * viewUp[2] - forward[2] * viewUp[1],
                forward[2] * viewUp[0] - forward[0] * viewUp[2],
                forward[0] * viewUp[1] - forward[1] * viewUp[0]
            ];
            
            // Normalize right vector
            const rightLength = Math.sqrt(right[0]**2 + right[1]**2 + right[2]**2);
            if (rightLength === 0) return null;
            
            right[0] /= rightLength;
            right[1] /= rightLength;
            right[2] /= rightLength;
            
            // Recalculate up vector to ensure orthogonality
            const up = [
                right[1] * forward[2] - right[2] * forward[1],
                right[2] * forward[0] - right[0] * forward[2],
                right[0] * forward[1] - right[1] * forward[0]
            ];

            // Calculate distance from camera to focal point
            const distance = Math.sqrt(
                (position[0] - focalPoint[0])**2 +
                (position[1] - focalPoint[1])**2 +
                (position[2] - focalPoint[2])**2
            );

            // Use a reasonable scale factor for 3D volume
            const scale = distance * 0.5; // Adjust this based on your volume size

            // Calculate world position on the focal plane
            const worldX = focalPoint[0] + right[0] * normalizedX * scale + up[0] * normalizedY * scale;
            const worldY = focalPoint[1] + right[1] * normalizedX * scale + up[1] * normalizedY * scale;
            const worldZ = focalPoint[2] + right[2] * normalizedX * scale + up[2] * normalizedY * scale;

            return [worldX, worldY, worldZ];

        } catch (error) {
            console.error('Error in screen to world conversion:', error);
            return null;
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
        
        // FIX: Ensure distance calculation is done properly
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
        
        // FIX: Recalculate distance each time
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
        
        // FIX: Final distance calculation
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
            
            // Create simple line geometry manually
            if (window.vtk && window.vtk.Common && window.vtk.Common.DataModel) {
                const { vtkPolyData } = window.vtk.Common.DataModel;
                const { vtkPoints, vtkCellArray } = window.vtk.Common.Core;
                const { vtkActor, vtkMapper } = window.vtk.Rendering.Core;
                
                // Create points
                const points = vtkPoints.newInstance();
                points.insertNextPoint(...measurement.startPoint);
                points.insertNextPoint(...measurement.endPoint);
                
                // Create line connectivity
                const lines = vtkCellArray.newInstance();
                lines.insertNextCell([0, 1]); // Connect points 0 and 1
                
                // Create polydata
                const polyData = vtkPolyData.newInstance();
                polyData.setPoints(points);
                polyData.setLines(lines);
                
                // Create mapper and actor
                const mapper = vtkMapper.newInstance();
                mapper.setInputData(polyData);
                
                const actor = vtkActor.newInstance();
                actor.setMapper(mapper);
                
                // Set line properties
                const property = actor.getProperty();
                property.setColor(0, 1, 0); // Green color
                property.setLineWidth(3);
                
                renderer.addActor(actor);
                measurement.lineActor = actor;
                measurement.polyData = polyData; // Store for updates
                
                console.log('Line actor created successfully');
            }
        } catch (error) {
            console.error('Error creating line actor:', error);
        }
    }

    createSphereActors(measurement) {
        try {
            if (window.vtk && window.vtk.Filters && window.vtk.Filters.Sources) {
                const { vtkSphereSource } = window.vtk.Filters.Sources;
                const { vtkActor, vtkMapper } = window.vtk.Rendering.Core;
                const renderer = this.viewport.getRenderer();
                
                // Create spheres for start and end points
                [measurement.startPoint, measurement.endPoint].forEach((point, index) => {
                    const sphereSource = vtkSphereSource.newInstance({
                        radius: 1.5,
                        center: point
                    });
                    
                    const mapper = vtkMapper.newInstance();
                    mapper.setInputConnection(sphereSource.getOutputPort());
                    
                    const actor = vtkActor.newInstance();
                    actor.setMapper(mapper);
                    
                    const property = actor.getProperty();
                    property.setColor(1, 0.8, 0); // Yellow color for endpoints
                    
                    renderer.addActor(actor);
                    measurement.sphereActors.push({
                        actor: actor,
                        source: sphereSource
                    });
                });
            }
        } catch (error) {
            console.error('Error creating sphere actors:', error);
        }
    }

    // FIX: Improved text overlay creation and update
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
            
            // FIX: Initialize with current length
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

    // FIX: Improved actor updates
    updateMeasurementActors(measurement) {
        try {
            // Update line actor
            if (measurement.lineActor && measurement.polyData) {
                const points = measurement.polyData.getPoints();
                points.setPoint(0, ...measurement.startPoint);
                points.setPoint(1, ...measurement.endPoint);
                points.modified();
                measurement.polyData.modified();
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
            
            // FIX: Update text with current length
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

    // FIX: Proper distance calculation
    calculateDistance(point1, point2) {
        if (!point1 || !point2) return 0;
        
        const dx = point2[0] - point1[0];
        const dy = point2[1] - point1[1];
        const dz = point2[2] - point1[2];
        
        const distance = Math.sqrt(dx*dx + dy*dy + dz*dz);
        
        console.log(`Distance calculation: ${point1} to ${point2} = ${distance}`);
        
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
}