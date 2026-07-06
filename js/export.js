/**
 * export.js
 * Utility wrapper for generating and downloading PDFs via jsPDF in the browser.
 */

import { showToast } from './ui.js';

/**
 * Generates and downloads a formatted PDF from notes, roadmaps, or summaries.
 * Handles margins, page-wrapping, titles, and clean typography.
 * 
 * @param {string} filenameTitle - The title header and filename
 * @param {string} contentMarkdownOrText - Content body
 */
export function exportToPdf(filenameTitle, contentMarkdownOrText) {
  try {
    if (!window.jspdf) {
      throw new Error('jsPDF library failed to load. Check internet connection.');
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageHeight = doc.internal.pageSize.height;
    const pageWidth = doc.internal.pageSize.width;
    const margin = 20; // 20mm margins
    const maxContentWidth = pageWidth - (margin * 2);
    
    let cursorY = 25;

    // 1. Add Document Header / Branding
    doc.setFillColor(168, 85, 247); // Violet brand color
    doc.rect(0, 0, pageWidth, 6, 'F');

    // 2. Add Title
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(filenameTitle, margin, cursorY);
    cursorY += 10;

    // Subheader Line
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.5);
    doc.line(margin, cursorY, pageWidth - margin, cursorY);
    cursorY += 12;

    // 3. Process Content Text (Strip simple markdown tags for clean text rendering)
    let cleanText = contentMarkdownOrText
      .replace(/### (.*)/g, '$1')
      .replace(/## (.*)/g, '$1')
      .replace(/# (.*)/g, '$1')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`(.*?)`/g, '$1');

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85); // slate-700

    // Split text to fit inside pages margins
    const splitLines = doc.splitTextToSize(cleanText, maxContentWidth);
    const lineHeight = 6;

    for (let i = 0; i < splitLines.length; i++) {
      // Check if line overflows current page bounds
      if (cursorY + lineHeight > pageHeight - margin) {
        doc.addPage();
        // Re-draw purple bar on new pages
        doc.setFillColor(168, 85, 247);
        doc.rect(0, 0, pageWidth, 4, 'F');
        cursorY = 20; // reset cursor at top of new page
      }
      
      doc.text(splitLines[i], margin, cursorY);
      cursorY += lineHeight;
    }

    // 4. Download Trigger
    const cleanFilename = filenameTitle.toLowerCase().replace(/[^a-z0-9]/g, '_') + '.pdf';
    doc.save(cleanFilename);
    showToast('PDF Exported Successfully!', 'success');
  } catch (error) {
    console.error('PDF Export Error:', error);
    showToast(error.message || 'Error occurred during PDF generation', 'error');
  }
}

/**
 * Helper to export study records as a JSON backup file
 * @param {object} fullData - Full storage manifest
 */
export function exportToJsonBackup(fullData) {
  try {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `edumind_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Settings & Data Backup Exported!', 'success');
  } catch (e) {
    showToast('Failed to export study logs JSON', 'error');
  }
}
