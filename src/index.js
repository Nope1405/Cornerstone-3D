/**
 * Medical 3D Imaging Tool - Main Entry Point
 * Simple prototype with Webpack-dev-server and Cornerstone3D
 */

import './styles.css';
import CornerstoneViewer from './viewer.js';
import DicomLoader from './dicom-loader.js';
import MedicalTools from './tools-simple.js';

class MedicalImagingApp {
    constructor() {
        this.viewer = null;
        this.dicomLoader = null;
        this.medicalTools = null;
        this.currentImages = [];
        this.isInitialized = false;
    }

    /**
     * Initialize the application
     */
    async init() {
        try {
            console.log('Initializing Medical 3D Imaging Tool...');
            
            // Show loading state
            this.showAppLoading();
            
            // Initialize components
            this.viewer = new CornerstoneViewer('cornerstone-viewport');
            this.dicomLoader = new DicomLoader();
            this.medicalTools = new MedicalTools();
            
            // Initialize viewer
            await this.viewer.initialize();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Hide loading state
            this.hideAppLoading();
            
            this.isInitialized = true;
            console.log('Medical 3D Imaging Tool initialized successfully');
            
            // Show welcome message
            this.showSuccessMessage('Application loaded successfully. Upload a DICOM file to begin.');
            
        } catch (error) {
            console.error('Error initializing application:', error);
            this.showErrorMessage(`Failed to initialize application: ${error.message}`);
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

        // Tool buttons
        const toolButtons = {
            'pan-tool': 'Pan',
            'zoom-tool': 'Zoom',
            'window-level-tool': 'Window/Level',
            'length-tool': 'Measure'
        };

        Object.entries(toolButtons).forEach(([buttonId, toolName]) => {
            const button = document.getElementById(buttonId);
            if (button) {
                button.addEventListener('click', () => {
                    this.setActiveTool(toolName, button);
                });
            }
        });

        // Window resize
        window.addEventListener('resize', () => {
            if (this.viewer) {
                this.viewer.resize();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (event) => {
            this.handleKeyboardShortcuts(event);
        });

        console.log('Event listeners set up successfully');
    }

    /**
     * Handle file upload
     * @param {Event} event - File input change event
     */
    async handleFileUpload(event) {
        const files = event.target.files;
        if (!files || files.length === 0) {
            return;
        }

        try {
            console.log(`Loading ${files.length} file(s)...`);
            this.showLoadingMessage('Processing DICOM files...');

            if (files.length === 1) {
                // Single file
                await this.loadSingleDicomFile(files[0]);
            } else {
                // Multiple files
                await this.loadMultipleDicomFiles(files);
            }

        } catch (error) {
            console.error('Error handling file upload:', error);
            this.showErrorMessage(`Failed to load DICOM files: ${error.message}`);
        }
    }

    /**
     * Load single DICOM file
     * @param {File} file - DICOM file
     */
    async loadSingleDicomFile(file) {
        try {
            const result = await this.dicomLoader.loadDicomFile(file);
            
            // Display image
            await this.viewer.displayImage(result.imageId, result.metadata);
            
            // Initialize tools for this viewport
            await this.initializeToolsForViewport();
            
            // Store current images
            this.currentImages = [result];
            
            this.showSuccessMessage(`Successfully loaded: ${file.name}`);
            
        } catch (error) {
            throw new Error(`Failed to load ${file.name}: ${error.message}`);
        }
    }

    /**
     * Load multiple DICOM files
     * @param {FileList} files - Multiple DICOM files
     */
    async loadMultipleDicomFiles(files) {
        try {
            const results = await this.dicomLoader.loadMultipleDicomFiles(files);
            
            if (results.successful.length === 0) {
                throw new Error('No DICOM files could be loaded');
            }

            // Create image stack
            const imageIds = results.successful.map(result => result.imageId);
            const metadata = results.successful[0].metadata;
            
            // Display image stack
            await this.viewer.displayImageStack(imageIds, metadata);
            
            // Initialize tools for this viewport
            await this.initializeToolsForViewport();
            
            // Store current images
            this.currentImages = results.successful;
            
            let message = `Successfully loaded ${results.successful.length} files`;
            if (results.failed.length > 0) {
                message += ` (${results.failed.length} failed)`;
                console.warn('Failed files:', results.failed);
            }
            
            this.showSuccessMessage(message);
            
        } catch (error) {
            throw new Error(`Failed to load DICOM files: ${error.message}`);
        }
    }

    /**
     * Initialize tools for the current viewport
     */
    async initializeToolsForViewport() {
        if (!this.medicalTools || !this.viewer) {
            return;
        }

        try {
            const viewport = this.viewer.getViewport();
            if (viewport) {
                await this.medicalTools.initializeTools(viewport);
                console.log('Tools initialized for viewport');
            }
        } catch (error) {
            console.error('Error initializing tools:', error);
        }
    }

    /**
     * Set active tool
     * @param {string} toolName - Name of the tool to activate
     * @param {HTMLElement} buttonElement - Button element that was clicked
     */
    setActiveTool(toolName, buttonElement) {
        if (!this.medicalTools) {
            console.warn('Medical tools not initialized');
            return;
        }

        try {
            // Update UI
            this.updateToolButtonStates(buttonElement);
            
            // Set active tool
            this.medicalTools.setActiveTool(toolName);
            
            console.log('Active tool set to:', toolName);
            
        } catch (error) {
            console.error('Error setting active tool:', error);
            this.showErrorMessage(`Failed to activate ${toolName} tool`);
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
            case 'p':
                event.preventDefault();
                this.setActiveTool('Pan', document.getElementById('pan-tool'));
                break;
            case 'z':
                event.preventDefault();
                this.setActiveTool('Zoom', document.getElementById('zoom-tool'));
                break;
            case 'w':
                event.preventDefault();
                this.setActiveTool('Window/Level', document.getElementById('window-level-tool'));
                break;
            case 'm':
                event.preventDefault();
                this.setActiveTool('Measure', document.getElementById('length-tool'));
                break;
            case 'r':
                event.preventDefault();
                this.resetView();
                break;
            case 'escape':
                event.preventDefault();
                this.clearAnnotations();
                break;
        }
    }

    /**
     * Reset viewport view
     */
    resetView() {
        if (this.viewer) {
            this.viewer.resetCamera();
            this.showSuccessMessage('View reset');
        }
    }

    /**
     * Clear all annotations
     */
    clearAnnotations() {
        if (this.medicalTools) {
            this.medicalTools.clearAnnotations();
            this.showSuccessMessage('Annotations cleared');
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
            viewerReady: this.viewer?.isReady() || false,
            toolsReady: this.medicalTools?.isInitialized || false
        };
    }

    /**
     * Destroy the application and cleanup
     */
    destroy() {
        try {
            // Destroy components
            if (this.medicalTools) {
                this.medicalTools.destroy();
            }
            
            if (this.viewer) {
                this.viewer.destroy();
            }

            // Clear references
            this.medicalTools = null;
            this.viewer = null;
            this.dicomLoader = null;
            this.currentImages = [];
            this.isInitialized = false;

            console.log('Medical imaging application destroyed');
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

// Hot Module Replacement for development
if (module.hot) {
    module.hot.accept('./viewer.js', () => {
        console.log('Viewer module updated');
    });
    
    module.hot.accept('./dicom-loader.js', () => {
        console.log('DICOM loader module updated');
    });
    
    module.hot.accept('./tools-simple.js', () => {
        console.log('Tools module updated');
    });
    
    module.hot.accept('./styles.css', () => {
        console.log('Styles updated');
    });
}