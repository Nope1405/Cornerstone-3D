/**
 * Medical 3D Imaging Tool - Main Entry Point
 * 3D Volume Viewer with Cornerstone3D
 */

import './styles.css';
import VolumeViewer3D from './volume-viewer-3d.js';
import DicomLoader from './dicom-loader.js';
import VolumeTools3D from './volume-tools-3d.js';

class MedicalImagingApp {
    constructor() {
        this.volumeViewer = null;
        this.dicomLoader = null;
        this.volumeTools = null;
        this.currentImages = [];
        this.isInitialized = false;
    }

    /**
     * Initialize the 3D volume application
     */
    async init() {
        try {
            console.log('Initializing Medical 3D Volume Imaging Tool...');
            
            // Show loading state
            this.showAppLoading();
            
            // Initialize components (volume viewer will handle cornerstone.init())
            this.volumeViewer = new VolumeViewer3D('cornerstone-viewport');
            this.dicomLoader = new DicomLoader();
            this.volumeTools = new VolumeTools3D();
            
            // Initialize 3D volume viewer (this will call cornerstone.init())
            await this.volumeViewer.initialize();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Hide loading state
            this.hideAppLoading();
            
            this.isInitialized = true;
            console.log('Medical 3D Volume Imaging Tool initialized successfully');
            
            // Show welcome message
            this.showSuccessMessage('3D Volume Viewer loaded successfully. Upload DICOM files to begin.');
            
        } catch (error) {
            console.error('Error initializing application:', error);
            this.showErrorMessage(`Failed to initialize 3D application: ${error.message}`);
        }
    }

    /**
     * Set up event listeners for UI interactions
     */
    setupEventListeners() {
        // File upload
        const fileInput = document.getElementById('dicom-file');
        if (fileInput) {
            fileInput.addEventListener('change', (event) => {
                this.handleFileUpload(event);
            });
        }

        // 3D Tool buttons
        const toolButtons = {
            'rotate-tool': 'Rotate',
            'pan-tool': 'Pan',
            'zoom-tool': 'Zoom',
            'opacity-tool': 'Opacity'
        };

        Object.entries(toolButtons).forEach(([buttonId, toolName]) => {
            const button = document.getElementById(buttonId);
            if (button) {
                button.addEventListener('click', () => {
                    this.setActiveTool(toolName, button);
                });
            }
        });

        // Volume controls
        const opacitySlider = document.getElementById('opacity-slider');
        if (opacitySlider) {
            opacitySlider.addEventListener('input', (event) => {
                this.setVolumeOpacity(parseFloat(event.target.value));
            });
        }

        const renderingModeSelect = document.getElementById('rendering-mode');
        if (renderingModeSelect) {
            renderingModeSelect.addEventListener('change', (event) => {
                this.setRenderingMode(event.target.value);
            });
        }

        // 3D Controls
        const resetCameraBtn = document.getElementById('reset-camera');
        if (resetCameraBtn) {
            resetCameraBtn.addEventListener('click', () => {
                if (this.volumeViewer && this.volumeViewer.isReady()) {
                    this.volumeViewer.resetCamera();
                    this.showSuccessMessage('Camera view reset');
                }
            });
        }

        const randomRotationBtn = document.getElementById('random-rotation');
        if (randomRotationBtn) {
            randomRotationBtn.addEventListener('click', () => {
                if (this.volumeViewer && this.volumeViewer.isReady()) {
                    this.volumeViewer.applyRandomRotation();
                    this.showSuccessMessage('Applied random rotation');
                }
            });
        }

        const enableRotationCheckbox = document.getElementById('enable-rotation');
        if (enableRotationCheckbox) {
            enableRotationCheckbox.addEventListener('change', (e) => {
                if (this.volumeViewer && this.volumeViewer.isReady()) {
                    this.volumeViewer.setRotationEnabled(e.target.checked);
                    this.showSuccessMessage(e.target.checked ? 'Rotation enabled' : 'Rotation disabled');
                }
            });
        }

        // Preset view buttons
        document.getElementById('view-anterior')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('anterior');
        });
        
        document.getElementById('view-posterior')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('posterior');
        });
        
        document.getElementById('view-left')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('left');
        });
        
        document.getElementById('view-right')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('right');
        });
        
        document.getElementById('view-superior')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('superior');
        });
        
        document.getElementById('view-inferior')?.addEventListener('click', () => {
            this.volumeViewer?.setPresetView('inferior');
        });

        // Manual rotation buttons
        document.getElementById('rotate-x-pos')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('x', 15);
        });
        
        document.getElementById('rotate-x-neg')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('x', -15);
        });
        
        document.getElementById('rotate-y-pos')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('y', 15);
        });
        
        document.getElementById('rotate-y-neg')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('y', -15);
        });
        
        document.getElementById('rotate-z-pos')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('z', 15);
        });
        
        document.getElementById('rotate-z-neg')?.addEventListener('click', () => {
            this.volumeViewer?.rotateAroundAxis('z', -15);
        });

        // Window resize
        window.addEventListener('resize', () => {
            if (this.volumeViewer) {
                this.volumeViewer.resize();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (event) => {
            this.handleKeyboardShortcuts(event);
        });

        console.log('Event listeners set up successfully');
    }

    /**
     * Handle file upload for volume creation
     * @param {Event} event - File input change event
     */
    async handleFileUpload(event) {
        const files = event.target.files;
        if (!files || files.length === 0) {
            return;
        }

        try {
            console.log(`Loading ${files.length} file(s) for 3D volume...`);
            this.showLoadingMessage('Processing DICOM files for 3D volume...');

            if (files.length === 1) {
                this.showErrorMessage('3D Volume viewer requires multiple DICOM files. Please select multiple files from the same series.');
                return;
            }

            // Load multiple files for volume creation
            await this.loadVolumeFromFiles(files);

        } catch (error) {
            console.error('Error handling file upload:', error);
            this.showErrorMessage(`Failed to load DICOM files: ${error.message}`);
        }
    }

    /**
     * Load volume from multiple DICOM files
     * @param {FileList} files - Multiple DICOM files
     */
    async loadVolumeFromFiles(files) {
        try {
            const results = await this.dicomLoader.loadMultipleDicomFiles(files);
            
            if (results.successful.length < 2) {
                throw new Error('Need at least 2 DICOM files to create a 3D volume');
            }

            // Create image stack for volume
            const imageIds = results.successful.map(result => result.imageId);
            const metadata = results.successful[0].metadata;
            
            // Display 3D volume
            await this.volumeViewer.displayVolume(imageIds, metadata);
            
            // Initialize tools for this viewport
            await this.initializeToolsForViewport();
            
            // Store current images
            this.currentImages = results.successful;
            
            let message = `Successfully created 3D volume from ${results.successful.length} files`;
            if (results.failed.length > 0) {
                message += ` (${results.failed.length} failed)`;
                console.warn('Failed files:', results.failed);
            }
            
            this.showSuccessMessage(message);
            
        } catch (error) {
            throw new Error(`Failed to create 3D volume: ${error.message}`);
        }
    }

    /**
     * Initialize tools for the current viewport
     */
    async initializeToolsForViewport() {
        if (!this.volumeTools || !this.volumeViewer) {
            return;
        }

        try {
            const viewport = this.volumeViewer.getViewport();
            if (viewport) {
                await this.volumeTools.initializeTools(viewport);
                console.log('3D volume tools initialized for viewport');
            }
        } catch (error) {
            console.error('Error initializing 3D volume tools:', error);
        }
    }

    /**
     * Set active tool
     * @param {string} toolName - Name of the tool to activate
     * @param {HTMLElement} buttonElement - Button element that was clicked
     */
    setActiveTool(toolName, buttonElement) {
        if (!this.volumeTools) {
            console.warn('3D volume tools not initialized');
            return;
        }

        try {
            // Update UI
            this.updateToolButtonStates(buttonElement);
            
            // Set active tool
            this.volumeTools.setActiveTool(toolName);
            
            console.log('Active 3D tool set to:', toolName);
            
        } catch (error) {
            console.error('Error setting active 3D tool:', error);
            this.showErrorMessage(`Failed to activate ${toolName} tool`);
        }
    }

    /**
     * Set volume opacity
     * @param {number} opacity - Opacity value (0-1)
     */
    setVolumeOpacity(opacity) {
        if (!this.volumeTools) {
            console.warn('3D volume tools not initialized');
            return;
        }

        try {
            this.volumeTools.setVolumeOpacity(opacity);
            console.log('Volume opacity set to:', opacity);
        } catch (error) {
            console.error('Error setting volume opacity:', error);
        }
    }

    /**
     * Set rendering mode
     * @param {string} mode - Rendering mode ('VR', 'MIP', 'MinIP')
     */
    setRenderingMode(mode) {
        if (!this.volumeTools) {
            console.warn('3D volume tools not initialized');
            return;
        }

        try {
            this.volumeTools.setRenderingMode(mode);
            console.log('Rendering mode set to:', mode);
        } catch (error) {
            console.error('Error setting rendering mode:', error);
        }
    }

    /**
     * Update tool button states
     * @param {HTMLElement} activeButton - Currently active button
     */
    updateToolButtonStates(activeButton) {
        // Remove active class from all tool buttons
        const toolButtons = document.querySelectorAll('.tool-btn');
        toolButtons.forEach(button => button.classList.remove('active'));
        
        // Add active class to current button
        if (activeButton) {
            activeButton.classList.add('active');
        }
    }

    /**
     * Handle keyboard shortcuts
     * @param {KeyboardEvent} event - Keyboard event
     */
    handleKeyboardShortcuts(event) {
        if (!this.isInitialized) {
            return;
        }

        // Prevent default behavior for our shortcuts
        switch (event.key.toLowerCase()) {
            case 'r':
                event.preventDefault();
                this.setActiveTool('Rotate', document.getElementById('rotate-tool'));
                break;
            case 'p':
                event.preventDefault();
                this.setActiveTool('Pan', document.getElementById('pan-tool'));
                break;
            case 'z':
                event.preventDefault();
                this.setActiveTool('Zoom', document.getElementById('zoom-tool'));
                break;
            case 'o':
                event.preventDefault();
                this.setActiveTool('Opacity', document.getElementById('opacity-tool'));
                break;
            case 'f':
                event.preventDefault();
                this.resetView();
                break;
            case '1':
                event.preventDefault();
                this.setRenderingMode('VR');
                break;
            case '2':
                event.preventDefault();
                this.setRenderingMode('MIP');
                break;
            case '3':
                event.preventDefault();
                this.setRenderingMode('MinIP');
                break;
        }
    }

    /**
     * Reset viewport view
     */
    resetView() {
        if (this.volumeViewer) {
            this.volumeViewer.resetCamera();
            this.showSuccessMessage('3D view reset');
        }
    }

    /**
     * Show loading message
     * @param {string} message - Loading message
     */
    showLoadingMessage(message) {
        this.showMessage(message, 'loading');
    }

    /**
     * Show success message
     * @param {string} message - Success message
     */
    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }

    /**
     * Show message in the UI
     * @param {string} message - Message to show
     * @param {string} type - Message type (loading, success, error)
     */
    showMessage(message, type = 'info') {
        // Remove existing messages
        const existingMessage = document.querySelector('.app-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        // Create message element
        const messageElement = document.createElement('div');
        messageElement.className = `app-message ${type}`;
        messageElement.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            border-radius: 6px;
            color: white;
            font-size: 0.9rem;
            z-index: 2000;
            max-width: 300px;
            word-wrap: break-word;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        `;

        // Set background color based on type
        switch (type) {
            case 'loading':
                messageElement.style.backgroundColor = '#3498db';
                messageElement.innerHTML = `
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <div class="loading-spinner" style="width: 16px; height: 16px;"></div>
                        ${message}
                    </div>
                `;
                break;
            case 'success':
                messageElement.style.backgroundColor = '#27ae60';
                messageElement.textContent = message;
                break;
            case 'error':
                messageElement.style.backgroundColor = '#e74c3c';
                messageElement.textContent = message;
                break;
            default:
                messageElement.style.backgroundColor = '#34495e';
                messageElement.textContent = message;
        }

        document.body.appendChild(messageElement);

        // Auto-remove message after delay
        const delay = type === 'error' ? 5000 : 3000;
        setTimeout(() => {
            if (messageElement.parentNode) {
                messageElement.remove();
            }
        }, delay);
    }

    /**
     * Show application loading state
     */
    showAppLoading() {
        const container = document.querySelector('.app');
        if (container) {
            const loadingOverlay = document.createElement('div');
            loadingOverlay.id = 'app-loading';
            loadingOverlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(255, 255, 255, 0.9);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 3000;
            `;
            loadingOverlay.innerHTML = `
                <div style="text-align: center;">
                    <div class="loading-spinner" style="margin: 0 auto 1rem; width: 40px; height: 40px;"></div>
                    <p style="color: #667eea; font-size: 1.1rem; font-weight: 500;">Initializing Medical Imaging Tool...</p>
                </div>
            `;
            document.body.appendChild(loadingOverlay);
        }
    }

    /**
     * Hide application loading state
     */
    hideAppLoading() {
        const loadingOverlay = document.getElementById('app-loading');
        if (loadingOverlay) {
            loadingOverlay.remove();
        }
    }

    /**
     * Get application status
     * @returns {Object} Application status information
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            hasImages: this.currentImages.length > 0,
            imageCount: this.currentImages.length,
            viewerReady: this.volumeViewer?.isReady() || false,
            toolsReady: this.volumeTools?.isInitialized || false
        };
    }

    /**
     * Destroy the application and cleanup
     */
    destroy() {
        try {
            // Destroy components
            if (this.volumeTools) {
                this.volumeTools.destroy();
            }
            
            if (this.volumeViewer) {
                this.volumeViewer.destroy();
            }

            // Clear references
            this.volumeTools = null;
            this.volumeViewer = null;
            this.dicomLoader = null;
            this.currentImages = [];
            this.isInitialized = false;

            console.log('Medical 3D imaging application destroyed');
        } catch (error) {
            console.error('Error destroying application:', error);
        }
    }
}

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM loaded, initializing Medical 3D Imaging Tool...');
    
    try {
        // Create global app instance
        window.medicalApp = new MedicalImagingApp();
        
        // Initialize the application
        await window.medicalApp.init();
        
    } catch (error) {
        console.error('Failed to initialize application:', error);
        
        // Show error to user
        const errorMessage = document.createElement('div');
        errorMessage.className = 'error-message';
        errorMessage.innerHTML = `
            <h3>Initialization Error</h3>
            <p>Failed to initialize the Medical 3D Imaging Tool:</p>
            <p><strong>${error.message}</strong></p>
            <p>Please refresh the page to try again.</p>
        `;
        
        const container = document.querySelector('.viewer-container');
        if (container) {
            container.appendChild(errorMessage);
        }
    }
});

// Note: Hot Module Replacement disabled to avoid WebSocket connection issues
// The application will use live reload instead for development