# Medical 3D Imaging Tool

Simple prototype with Webpack-dev-server and Cornerstone3D for medical imaging research and development.

![Medical 3D Imaging Tool](https://github.com/user-attachments/assets/b28cd1a1-f4b6-441c-9e6d-5bbc256e1d19)

## Overview

This is a research-friendly medical imaging tool built with modern web technologies. It provides a simple foundation for prototyping medical imaging applications with DICOM support, basic tools, and hot module replacement for rapid development.

## Features

- **DICOM File Support**: Upload and display medical DICOM images
- **Basic Medical Tools**: Pan, Zoom, Window/Level adjustment, and basic measurement
- **Modern Development**: Webpack-dev-server with Hot Module Replacement (HMR)
- **Responsive Design**: Clean UI that works on different screen sizes
- **Research-Oriented**: Easy to modify and extend for experiments

## Quick Start

### Prerequisites

- Node.js (version 14 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/hinh1108/medical-3d-imaging-tool.git
cd medical-3d-imaging-tool
```

2. Install dependencies:
```bash
npm install
```

3. Start development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:3000`

The application will automatically reload when you make changes to the source code.

## Available Scripts

- `npm run dev` - Start development server with HMR
- `npm run build` - Build for production
- `npm start` - Alias for `npm run dev`

## Project Structure

```
medical-3d-imaging-tool/
├── src/
│   ├── index.js          # Main application entry point
│   ├── viewer.js         # Cornerstone3D viewer implementation
│   ├── dicom-loader.js   # DICOM file loading logic
│   ├── tools-simple.js   # Basic medical tools implementation
│   └── styles.css        # Application styling
├── dist/                 # Build output directory
├── webpack.config.js     # Webpack configuration
├── package.json          # Project dependencies and scripts
├── index.html            # HTML template
└── README.md            # This file
```

## Usage

### Uploading DICOM Files

1. Click the "Upload DICOM File" button
2. Select one or more DICOM files from your computer
3. The image(s) will be displayed in the viewport
4. Image metadata will appear in the Information panel

### Using Medical Tools

- **Pan**: Default tool for moving the image around
- **Zoom**: Use mouse wheel or drag to zoom in/out
- **Window/Level**: Adjust image brightness and contrast
- **Measure**: Basic measurement tool (simplified implementation)

### Keyboard Shortcuts

- `P` - Switch to Pan tool
- `Z` - Switch to Zoom tool
- `W` - Switch to Window/Level tool
- `M` - Switch to Measure tool
- `R` - Reset view
- `Esc` - Clear annotations

## Technology Stack

### Core Technologies
- **Webpack 5** - Module bundler and development server
- **Cornerstone3D** - Medical imaging display and manipulation
- **ES6+ JavaScript** - Modern JavaScript features
- **CSS3** - Responsive styling

### Dependencies
- `@cornerstonejs/core` - Core Cornerstone3D functionality
- `@cornerstonejs/dicom-image-loader` - DICOM file loading
- `dicom-parser` - DICOM file parsing
- `webpack-dev-server` - Development server with HMR

## Development

### Hot Module Replacement

The development server supports HMR, meaning:
- CSS changes reload instantly
- JavaScript changes reload the affected modules
- No need to manually refresh the browser
- Development state is preserved when possible

### Adding New Features

1. **New Tools**: Extend `tools-simple.js` or create new tool modules
2. **UI Components**: Add new elements to `index.html` and style in `styles.css`
3. **DICOM Processing**: Enhance `dicom-loader.js` for additional metadata extraction
4. **Viewer Features**: Extend `viewer.js` for advanced display options

### Debugging

- Open browser developer tools to see console logs
- Source maps are enabled for easier debugging
- Use `console.log()` statements - they'll appear in browser console

## Research Applications

This tool is designed for:

- **Algorithm Testing**: Quick prototyping of medical imaging algorithms
- **UI/UX Research**: Experimenting with medical imaging interfaces
- **Educational Purposes**: Learning Cornerstone3D and medical imaging concepts
- **Proof of Concepts**: Building demonstrations for medical imaging ideas
- **Foundation Projects**: Starting point for larger medical imaging applications

## Browser Support

- Chrome (recommended)
- Firefox
- Safari
- Edge

WebGL support is required for optimal performance.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this for research and educational purposes.

## Notes

- This is a prototype/research tool - not intended for clinical use
- DICOM files are processed locally in the browser
- No data is sent to external servers
- For production use, add proper error handling and security measures

## Troubleshooting

### Common Issues

1. **Large bundle size warning**: This is normal for development builds with Cornerstone3D
2. **DICOM files not loading**: Ensure files have `.dcm` or `.dicom` extensions
3. **Tools not working**: Check browser console for error messages
4. **Performance issues**: Try with smaller DICOM files first

### Getting Help

- Check the browser console for error messages
- Ensure all dependencies are properly installed
- Try with known-good DICOM test files
- Clear browser cache if experiencing issues

## Future Enhancements

Potential areas for improvement:
- Advanced measurement tools
- 3D volume rendering
- Multi-planar reconstruction (MPR)
- DICOM series support
- Annotation persistence
- Export functionality
- More imaging modalities support
