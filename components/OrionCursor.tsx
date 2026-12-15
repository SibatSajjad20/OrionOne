"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";

type CursorMode = "default" | "text-hover" | "hover" | "text";
type CursorPalette = "sand" | "green" | "moss";
type TextColorKind = "light-text" | "green-text" | null;

const ORION_MARK_ARCH_PATH =
  "M50.00 0.05C77.61 0.05 100.00 22.44 100.00 50.05C100.00 51.64 99.92 53.21 99.78 54.77C93.99 58.08 75.99 62.67 71.37 60.79C73.00 57.56 73.91 53.91 73.91 50.05C73.91 36.85 63.21 26.14 50.00 26.14C36.75 26.14 26.02 36.91 26.09 50.16C18.69 42.76 6.51 47.32 0.14 53.79C0.05 52.56 0.00 51.31 0.00 50.05C0.00 22.44 22.39 0.05 50.00 0.05Z";
const ORION_MARK_WAVES_PATH =
  "M9.35 75.60C10.67 74.59 12.18 73.43 13.70 72.50C15.53 71.38 17.30 70.46 19.14 69.69C20.97 68.91 22.87 68.28 24.97 67.70C26.31 67.34 27.90 67.17 29.51 67.15C31.28 67.14 33.08 67.30 34.61 67.61C36.15 67.91 38.19 68.72 39.78 69.35C40.44 69.61 41.02 69.84 41.43 69.99C40.89 69.33 39.80 68.63 39.19 68.23L39.05 68.13C38.49 67.77 37.93 67.46 37.35 67.16C36.76 66.87 36.15 66.59 35.49 66.29C32.09 64.76 28.54 64.22 25.04 64.51C21.33 64.81 17.68 66.05 14.34 68.02C13.15 68.73 11.92 69.48 10.74 70.29C9.55 71.10 8.40 71.97 7.36 72.93C7.16 73.11 6.95 73.32 6.74 73.54L6.49 73.78C6.47 73.81 6.44 73.83 6.41 73.85C6.27 73.92 6.10 73.87 6.03 73.73L5.76 73.22C5.69 73.08 5.60 72.92 5.51 72.72C5.44 72.61 5.47 72.45 5.57 72.36C6.47 71.63 7.81 70.55 9.32 69.42C10.83 68.28 12.50 67.11 14.06 66.20C17.37 64.27 20.85 62.99 24.44 62.60C27.75 62.24 31.14 62.64 34.57 63.99C34.69 64.03 34.86 64.11 35.05 64.19C35.21 64.26 35.38 64.34 35.58 64.42C35.98 64.59 36.38 64.77 36.50 64.82C36.42 64.47 36.11 64.10 35.65 63.72C35.00 63.18 34.07 62.65 33.02 62.17C31.26 61.36 29.32 60.77 27.55 60.37C25.35 59.88 23.42 59.70 22.47 59.80L22.44 59.80C15.77 59.83 10.84 63.99 6.02 68.05C5.47 68.52 4.91 68.99 4.39 69.42C4.37 69.43 4.35 69.45 4.32 69.46C4.17 69.52 4.01 69.45 3.95 69.31C3.87 69.13 3.80 68.94 3.71 68.73C3.62 68.50 3.55 68.30 3.49 68.15C3.45 68.05 3.47 67.92 3.56 67.84C6.03 65.59 8.96 63.11 12.14 61.19C15.34 59.27 18.78 57.91 22.27 57.90C23.41 57.68 25.97 58.33 28.24 58.91C29.65 59.27 30.95 59.60 31.67 59.66C31.88 59.68 31.99 59.81 32.00 59.76C31.99 59.16 31.69 58.97 31.16 58.66C31.05 58.60 30.93 58.53 30.79 58.44C30.17 58.04 29.56 57.74 28.90 57.41L28.83 57.38C28.20 57.06 27.45 56.73 26.68 56.43C25.97 56.16 25.24 55.92 24.55 55.73L24.53 55.73C20.58 54.31 16.94 54.74 13.38 56.37C9.79 58.01 6.28 60.87 2.63 64.26C2.59 64.30 2.55 64.32 2.50 64.34C2.35 64.38 2.19 64.29 2.15 64.14C2.10 63.99 2.05 63.79 1.98 63.54C1.92 63.34 1.87 63.14 1.82 62.95C1.79 62.85 1.82 62.74 1.90 62.66C2.77 61.82 3.94 60.81 5.06 59.88C6.43 58.75 7.73 57.74 8.35 57.32C10.75 55.71 13.32 54.31 16.01 53.59C18.73 52.87 21.56 52.83 24.46 53.93C24.85 54.07 25.95 54.41 26.87 54.67C27.49 54.84 28.02 54.97 28.16 54.97L28.16 54.97L28.16 54.97C28.02 54.81 27.78 54.60 27.46 54.36C26.06 53.33 23.34 51.88 21.81 51.41C18.45 50.37 15.59 50.34 12.93 51.06C10.26 51.79 7.78 53.26 5.18 55.22L2.25 57.82C2.09 57.98 1.93 58.13 1.78 58.28C1.64 58.41 1.50 58.55 1.37 58.68C1.33 58.72 1.27 58.75 1.21 58.76C1.06 58.78 0.91 58.68 0.88 58.52C0.84 58.28 0.81 58.07 0.78 57.90C0.76 57.71 0.73 57.50 0.69 57.27C0.68 57.18 0.71 57.09 0.78 57.03L0.78 57.02C2.26 55.55 3.77 54.16 5.40 52.94C7.04 51.72 8.80 50.65 10.76 49.82C12.73 48.98 14.73 48.60 16.74 48.62C18.88 48.64 21.01 49.09 23.10 49.91C26.31 51.16 29.06 53.18 32.02 55.34C35.87 58.16 40.06 61.23 46.02 63.15C47.78 63.72 50.16 64.31 52.53 64.74C54.57 65.11 56.61 65.35 58.22 65.35L65.13 65.35L69.95 64.88C70.76 64.74 71.55 64.65 72.33 64.56C73.10 64.46 73.86 64.37 74.62 64.24C76.17 63.97 77.66 63.67 79.12 63.37C80.57 63.06 82.00 62.73 83.42 62.41C87.06 61.58 90.65 60.56 94.23 59.54L95.99 59.04C96.26 58.96 96.57 58.87 96.91 58.76C97.55 58.56 98.29 58.33 98.95 58.17C98.99 58.16 99.03 58.15 99.07 58.16C99.23 58.19 99.33 58.33 99.31 58.49C99.27 58.71 99.23 58.95 99.18 59.20C99.14 59.46 99.09 59.70 99.05 59.90C99.03 60.01 98.96 60.10 98.85 60.13C97.47 60.51 96.02 60.92 94.57 61.33C89.51 62.77 84.43 64.21 79.29 65.23C78.74 65.34 78.33 65.43 77.93 65.51C76.77 65.75 75.67 65.98 74.48 66.16C74.08 66.22 73.72 66.26 73.35 66.31C72.90 66.37 72.45 66.42 72.01 66.49L71.48 66.58C70.81 66.69 69.97 66.83 69.41 66.85C68.67 66.88 67.89 66.96 67.10 67.04C66.08 67.15 65.06 67.25 64.08 67.25C61.40 66.91 57.94 67.19 55.14 66.96C52.41 66.60 49.72 66.08 47.12 65.35C44.50 64.62 41.97 63.68 39.56 62.48C39.24 62.32 38.70 62.00 38.06 61.63C36.66 60.82 34.80 59.74 34.20 59.65C34.22 60.05 34.58 60.32 34.90 60.56L34.91 60.57C34.99 60.62 35.07 60.68 35.14 60.74C36.85 62.11 38.62 63.36 40.48 64.49C42.34 65.62 44.29 66.62 46.36 67.50C48.90 68.58 51.40 69.41 54.17 69.97C56.93 70.53 59.96 70.83 63.55 70.83L63.68 70.83C66.78 70.84 69.97 70.58 73.13 70.11C76.41 69.62 79.64 68.89 82.70 67.97L97.20 63.32C97.28 63.29 97.44 63.22 97.62 63.14L97.86 63.04C97.92 63.01 97.98 63.01 98.05 63.02C98.20 63.06 98.29 63.22 98.25 63.37C98.18 63.63 98.11 63.89 98.04 64.13C97.98 64.35 97.90 64.59 97.82 64.87C97.80 64.97 97.73 65.05 97.62 65.08L97.35 65.16C97.06 65.25 96.78 65.33 96.55 65.41C92.24 66.98 87.61 68.50 82.93 69.76C78.94 70.83 74.91 71.72 71.01 72.28C69.01 72.56 66.94 72.69 64.87 72.71C62.79 72.74 60.73 72.67 58.73 72.57L58.70 72.57L53.75 71.79C51.50 71.33 49.34 70.62 47.24 69.77C45.15 68.92 43.11 67.93 41.11 66.91L41.00 66.85C40.76 66.72 40.29 66.46 40.15 66.60C40.15 66.60 40.33 66.76 40.56 66.98C41.14 67.57 42.18 68.30 42.58 68.59L42.73 68.70C47.02 71.84 51.92 74.02 57.05 75.21C62.26 76.40 67.70 76.57 73.00 75.65C76.42 75.06 79.39 74.38 82.31 73.54C85.22 72.69 88.09 71.69 91.29 70.47C91.62 70.34 92.39 70.02 93.29 69.64C94.18 69.27 95.19 68.85 96.04 68.50C96.11 68.47 96.19 68.47 96.26 68.50C96.40 68.56 96.47 68.72 96.42 68.87C96.31 69.13 96.20 69.40 96.08 69.69C95.95 69.98 95.84 70.25 95.73 70.49C95.70 70.56 95.65 70.61 95.58 70.64C89.31 73.26 82.14 75.87 74.87 77.20C67.58 78.54 60.19 78.60 53.50 76.12C52.35 75.54 50.55 74.91 49.31 74.43C49.02 74.30 48.53 74.03 47.99 73.73C47.05 73.22 45.92 72.60 45.39 72.47C45.63 72.99 46.57 73.76 47.75 74.57C50.18 76.24 53.59 78.00 54.22 78.26C55.76 78.90 57.11 79.44 58.50 79.89C59.89 80.35 61.30 80.72 62.96 81.02C64.84 81.36 66.74 81.50 68.64 81.49C70.53 81.48 72.43 81.32 74.30 81.07C75.36 80.93 76.17 80.77 77.11 80.58L77.45 80.51C79.31 80.14 81.18 79.61 83.03 79.00C84.88 78.38 86.70 77.67 88.47 76.96C88.93 76.78 89.49 76.52 90.07 76.26C90.99 75.84 91.98 75.39 92.82 75.11C92.90 75.08 92.98 75.09 93.05 75.13C93.19 75.21 93.24 75.39 93.16 75.52C92.97 75.83 92.79 76.13 92.62 76.42C92.44 76.72 92.25 77.01 92.07 77.30C92.04 77.35 92.00 77.38 91.95 77.41C88.68 78.95 84.85 80.43 80.96 81.54C77.59 82.50 74.16 83.17 71.01 83.36C69.53 83.45 68.04 83.42 66.56 83.31C65.08 83.19 63.59 82.99 62.12 82.72C58.87 82.13 55.37 80.54 52.98 79.46C51.87 78.96 51.02 78.57 50.60 78.46C50.83 78.95 51.37 79.34 51.82 79.66C51.91 79.72 51.99 79.78 52.08 79.84C54.26 81.46 56.61 82.81 59.10 83.88C61.57 84.94 64.16 85.72 66.85 86.18C69.70 86.68 72.86 86.67 75.99 86.28C79.31 85.87 82.58 85.01 85.38 83.86C85.64 83.75 85.95 83.62 86.27 83.48C86.48 83.38 86.69 83.29 86.89 83.20C86.99 83.16 87.11 83.18 87.20 83.25C87.31 83.36 87.32 83.54 87.22 83.66C86.88 84.03 86.53 84.40 86.18 84.78C85.83 85.15 85.47 85.51 85.10 85.87C85.07 85.90 85.04 85.92 85.00 85.94C84.52 86.10 84.03 86.26 83.59 86.40C82.96 86.61 82.45 86.76 82.16 86.84C79.68 87.55 77.36 88.03 75.00 88.26C72.64 88.48 70.24 88.45 67.63 88.14C66.77 88.04 65.99 87.90 65.25 87.75C64.51 87.59 63.80 87.40 63.07 87.18C62.02 86.87 61.02 86.53 60.05 86.14C59.10 85.77 58.16 85.35 57.23 84.88C57.21 84.87 57.14 84.84 57.14 84.83C56.88 84.70 56.11 84.29 55.73 84.29C55.72 84.29 55.72 84.24 55.72 84.26C55.72 84.51 56.57 85.16 57.69 85.89C59.59 87.15 62.21 88.56 62.92 88.86C64.42 89.51 66.36 90.26 68.30 90.78C69.75 91.16 71.20 91.43 72.46 91.43C72.83 91.43 73.29 91.43 73.75 91.44C75.03 91.46 76.28 91.48 77.59 91.32C77.69 91.30 77.80 91.34 77.87 91.44C77.96 91.57 77.92 91.74 77.79 91.83C77.39 92.10 76.99 92.36 76.59 92.61C76.20 92.86 75.79 93.10 75.37 93.35C75.33 93.37 75.28 93.39 75.23 93.39C74.33 93.39 73.38 93.34 72.49 93.27C71.33 93.17 70.24 93.02 69.50 92.90C68.19 92.68 66.95 92.35 65.74 91.93C64.54 91.50 63.37 90.99 62.19 90.40C61.98 90.29 61.70 90.13 61.41 89.96C60.96 89.70 60.48 89.42 60.23 89.32C60.29 89.96 61.16 90.52 62.06 91.09L62.40 91.31C63.13 91.79 63.81 92.18 64.55 92.60C64.77 92.72 64.99 92.85 65.31 93.04C65.80 93.32 66.83 93.82 67.96 94.30C68.84 94.68 69.79 95.04 70.59 95.28C70.67 95.30 70.74 95.35 70.78 95.44C70.84 95.58 70.78 95.75 70.63 95.81C70.35 95.94 70.05 96.07 69.75 96.20C69.45 96.33 69.15 96.45 68.86 96.57C68.80 96.60 68.72 96.60 68.65 96.57C68.20 96.39 67.75 96.18 67.41 96.02C67.25 95.95 67.12 95.89 67.01 95.84C66.73 95.72 66.39 95.54 66.04 95.35C65.52 95.08 64.97 94.79 64.67 94.68C64.91 95.31 65.82 95.85 66.68 96.35C66.89 96.47 67.10 96.59 67.27 96.70C67.32 96.73 67.36 96.78 67.39 96.84C67.44 96.99 67.36 97.15 67.22 97.21C67.00 97.29 66.79 97.36 66.57 97.44C66.35 97.52 66.13 97.59 65.91 97.66C65.83 97.69 65.73 97.68 65.65 97.62C65.40 97.43 65.09 97.19 64.74 96.91C62.44 95.10 58.27 91.80 51.02 89.81C50.43 89.65 49.89 89.51 49.33 89.38C48.78 89.26 48.21 89.15 47.55 89.04C46.11 88.80 44.36 88.64 42.63 88.61C41.12 88.58 39.63 88.66 38.39 88.87C37.91 88.96 37.39 89.01 36.89 89.07C36.54 89.11 36.21 89.14 35.91 89.19L35.90 89.19C35.08 89.31 34.33 89.45 33.58 89.61C32.83 89.77 32.09 89.95 31.31 90.14C30.55 90.33 29.82 90.53 29.11 90.73C28.41 90.94 27.71 91.16 27.00 91.40C26.65 91.52 26.24 91.70 25.79 91.90C25.18 92.16 24.50 92.46 23.86 92.66C23.78 92.68 23.70 92.67 23.62 92.63C23.39 92.48 23.16 92.34 22.95 92.20L22.95 92.20C22.71 92.04 22.49 91.90 22.28 91.76C22.24 91.73 22.20 91.69 22.18 91.64C22.12 91.49 22.19 91.32 22.33 91.26C23.31 90.84 24.75 90.32 26.18 89.84C28.24 89.15 30.28 88.53 30.89 88.38C32.73 87.99 34.60 87.63 36.46 87.26C37.38 87.12 38.45 87.00 39.55 86.91C40.65 86.83 41.78 86.78 42.79 86.78C49.87 86.76 55.79 89.58 58.65 90.94C59.21 91.21 59.64 91.41 59.93 91.53C59.36 90.54 57.75 89.39 55.80 88.30C52.74 86.59 48.86 85.07 46.72 84.53C46.01 84.36 45.25 84.18 44.49 84.04C43.74 83.90 42.97 83.79 42.25 83.75L38.13 83.62C37.41 83.62 36.43 83.70 35.45 83.83C34.29 83.97 33.12 84.17 32.29 84.36C30.51 84.75 28.83 85.19 27.18 85.71C25.54 86.23 23.93 86.82 22.25 87.55C21.55 87.84 21.00 88.09 20.34 88.39L19.96 88.56L18.92 89.07C18.82 89.12 18.70 89.11 18.61 89.04C18.43 88.88 18.26 88.75 18.11 88.62C17.95 88.49 17.79 88.35 17.62 88.21C17.59 88.18 17.57 88.15 17.55 88.12C17.47 87.98 17.53 87.81 17.67 87.73C18.34 87.39 19.18 86.99 19.92 86.66C20.63 86.33 21.27 86.06 21.49 85.96C23.85 84.93 26.47 83.96 29.14 83.22C31.42 82.59 33.74 82.14 35.99 81.98L36.04 81.98C39.47 81.73 40.83 81.63 44.41 82.13C47.10 82.51 50.08 83.84 52.25 84.81C53.46 85.35 54.41 85.78 54.85 85.84C54.86 85.84 54.86 85.84 54.86 85.85C54.80 85.37 54.38 85.08 53.97 84.79C53.84 84.70 53.72 84.62 53.61 84.53C53.31 84.29 53.03 84.09 52.74 83.91C52.45 83.71 52.15 83.53 51.82 83.32C51.19 82.95 50.52 82.59 49.84 82.23C49.16 81.89 48.45 81.54 47.72 81.19C46.70 80.70 45.55 80.25 44.36 79.88C43.16 79.51 41.92 79.21 40.71 79.00C38.89 78.69 37.13 78.69 35.35 78.69L35.21 78.69L31.95 79.00C31.39 79.08 30.87 79.18 30.39 79.27C29.91 79.37 29.45 79.47 28.99 79.59C28.03 79.83 27.10 80.10 26.18 80.39C25.26 80.69 24.37 81.01 23.49 81.36C22.22 81.85 20.99 82.38 19.78 82.95C18.57 83.52 17.39 84.14 16.22 84.80C15.92 84.97 15.65 85.15 15.39 85.32L15.08 85.53C14.96 85.61 14.81 85.60 14.71 85.50L14.30 85.08L13.90 84.66C13.88 84.64 13.86 84.62 13.84 84.60C13.77 84.46 13.82 84.28 13.96 84.21C14.59 83.87 15.16 83.55 15.70 83.25C17.72 82.14 19.28 81.28 22.55 79.84C24.32 79.05 26.70 78.22 29.10 77.62C31.10 77.13 33.11 76.79 34.81 76.79C36.46 76.79 38.10 76.81 39.71 76.97C41.33 77.13 42.93 77.43 44.51 77.98L45.08 78.18C45.85 78.44 46.51 78.67 47.34 79.04C47.47 79.10 47.66 79.19 47.88 79.29C48.58 79.62 49.56 80.08 50.06 80.22C49.54 79.47 48.59 78.72 47.49 78.04C45.56 76.86 43.19 75.88 41.85 75.39C37.14 73.66 32.49 73.51 27.97 74.40C23.44 75.30 19.05 77.26 14.87 79.73C14.69 79.83 14.19 80.18 13.59 80.59C12.99 81.00 12.31 81.48 11.75 81.85C11.63 81.93 11.46 81.90 11.37 81.79L11.02 81.35C10.91 81.21 10.80 81.07 10.67 80.90L10.66 80.89C10.57 80.76 10.60 80.58 10.73 80.49L14.01 78.27C16.11 76.97 18.57 75.67 21.10 74.61C23.29 73.69 25.55 72.94 27.70 72.53C29.94 72.10 32.13 71.89 34.31 71.96C36.49 72.04 38.66 72.40 40.84 73.13C41.10 73.22 41.54 73.42 42.06 73.65C43.00 74.08 44.18 74.61 44.86 74.74C45.02 74.77 45.11 74.85 45.12 74.84L45.12 74.82C45.26 74.27 44.67 73.92 44.16 73.63C44.02 73.54 43.88 73.46 43.76 73.38C43.42 73.15 43.08 72.94 42.75 72.75C42.40 72.55 42.05 72.37 41.69 72.19C37.06 69.87 32.79 68.93 28.57 69.18C24.34 69.43 20.14 70.87 15.65 73.33C14.59 73.91 13.15 74.78 11.78 75.71C10.71 76.44 9.68 77.21 8.92 77.89C8.91 77.91 8.89 77.92 8.88 77.94C8.74 78.02 8.57 77.99 8.48 77.86L8.20 77.43L7.93 77.00C7.85 76.88 7.88 76.71 8.00 76.62C8.41 76.32 8.86 75.97 9.35 75.60ZM54.87 85.96L54.86 85.89C54.87 85.93 54.86 85.97 54.87 85.96ZM28.30 54.97C28.34 54.94 28.29 54.96 28.25 54.97C28.28 54.97 28.29 54.97 28.30 54.97L28.30 54.97ZM64.81 98.02C64.57 98.09 64.31 98.17 64.03 98.25C63.76 98.33 63.49 98.40 63.24 98.47C63.17 98.49 63.10 98.48 63.04 98.45C62.63 98.25 62.17 98.01 61.76 97.79C61.35 97.58 60.99 97.39 60.77 97.29C56.21 95.18 51.45 94.11 46.62 93.89C41.36 93.64 36.03 94.40 30.82 95.90L30.60 95.97L30.32 96.07C30.24 96.09 30.16 96.09 30.10 96.05C29.81 95.93 29.52 95.80 29.22 95.66C28.91 95.52 28.62 95.38 28.34 95.24C28.19 95.17 28.13 95.00 28.20 94.86C28.24 94.79 28.30 94.74 28.37 94.71C29.90 94.24 32.15 93.65 34.22 93.18C36.13 92.75 37.88 92.42 38.78 92.36C43.27 92.07 47.04 91.93 50.71 92.38C54.40 92.83 57.99 93.87 62.12 95.94L62.18 95.97C62.56 96.16 64.01 96.88 64.90 97.51C65.02 97.60 65.05 97.78 64.96 97.91C64.92 97.96 64.87 98.00 64.81 98.02ZM59.14 99.40C58.52 99.52 57.91 99.62 57.29 99.71C56.67 99.80 56.04 99.88 55.41 99.94C55.38 99.95 55.35 99.95 55.32 99.94L54.18 99.72C50.34 99.29 49.32 99.29 46.50 99.31C45.79 99.31 44.99 99.31 44.39 99.31C44.07 99.31 43.68 99.34 43.26 99.38C42.83 99.42 42.36 99.48 41.88 99.54C41.86 99.54 41.83 99.54 41.80 99.54C41.17 99.43 40.54 99.31 39.91 99.18C39.27 99.05 38.65 98.91 38.04 98.76C37.88 98.72 37.79 98.56 37.83 98.41C37.86 98.29 37.96 98.21 38.07 98.20C39.29 98.00 40.71 97.80 41.90 97.64C42.99 97.51 43.88 97.41 44.25 97.41C44.97 97.41 45.56 97.41 46.14 97.40C48.53 97.37 50.86 97.34 53.28 97.75C53.75 97.83 54.20 97.90 54.66 97.98C56.08 98.20 57.63 98.45 58.82 98.76L59.18 98.85C59.33 98.88 59.42 99.04 59.38 99.19C59.35 99.31 59.25 99.39 59.14 99.40Z";

const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable="true"], [data-cursor="text"], [data-cursor="none"]';

const HOVER_TARGET_SELECTOR =
  'a, button, [role="button"], select, summary, label[for], [data-cursor="hover"], [data-magnetic], .cursor-pointer, [title="Orion One · Click to advance"]';

const LIGHT_SURFACE_SELECTOR =
  '[data-cursor-theme="light"], [data-header-theme="sand"], .bg-\\[\\#EDE5DA\\], .bg-sand, .bg-white';

const GREEN_SURFACE_SELECTOR = '.bg-\\[\\#62AA9E\\], .bg-mint';

const INLINE_TEXT_SELECTOR =
  ".orion-split-char, .orion-split-word, .orion-split-line, span, em, i, strong, b, small, cite, label";

const BLOCK_TEXT_SELECTOR =
  "h1, h2, h3, h4, h5, h6, p, blockquote, li, dt, dd, figcaption";

function classifyElementTextColor(el: Element): "light-text" | "green-text" {
  if (el.closest(".text-mint-gradient, .type-eyebrow")) {
    return "green-text";
  }
  if (el.closest(".text-sand-gradient")) {
    return "light-text";
  }

  const colorStr = window.getComputedStyle(el).color;
  const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    const r = parseInt(match[1], 10);
    const g = parseInt(match[2], 10);
    // Mint/Moss/Martian greens have G noticeably greater than R, or dark moss text has low R & G
    if (g - r > 12 || (r < 90 && g < 100)) {
      return "green-text";
    }
  }
  return "light-text";
}

export default function OrionCursor() {
  const [isFinePointer, setIsFinePointer] = useState(false);
  const pathname = usePathname();

  const cursorRef = useRef<HTMLDivElement>(null);
  const sandGroupRef = useRef<SVGGElement>(null);
  const greenGroupRef = useRef<SVGGElement>(null);
  const mossGroupRef = useRef<SVGGElement>(null);
  const refreshBlocksRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const updateMatch = () => setIsFinePointer(mq.matches);
    updateMatch();
    mq.addEventListener("change", updateMatch);
    return () => mq.removeEventListener("change", updateMatch);
  }, []);

  // Refresh cached text blocks whenever route changes
  useEffect(() => {
    if (!isFinePointer) return;
    const t1 = setTimeout(() => refreshBlocksRef.current?.(), 60);
    const t2 = setTimeout(() => refreshBlocksRef.current?.(), 450);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pathname, isFinePointer]);

  useEffect(() => {
    if (!isFinePointer) {
      document.body.classList.remove("orion-cursor-active");
      return;
    }

    const cursorEl = cursorRef.current;
    const sandGroupEl = sandGroupRef.current;
    const greenGroupEl = greenGroupRef.current;
    const mossGroupEl = mossGroupRef.current;

    if (!cursorEl || !sandGroupEl || !greenGroupEl || !mossGroupEl) {
      return;
    }

    const sharedRange = document.createRange();
    let cachedTextBlocks: HTMLElement[] = [];

    const refreshTextBlocks = () => {
      cachedTextBlocks = Array.from(
        document.querySelectorAll<HTMLElement>(BLOCK_TEXT_SELECTOR)
      );
    };
    refreshBlocksRef.current = refreshTextBlocks;
    refreshTextBlocks();

    let mutationTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver(() => {
      if (mutationTimer) return;
      mutationTimer = setTimeout(() => {
        mutationTimer = null;
        refreshTextBlocks();
      }, 250);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const pointer = {
      x: -100,
      y: -100,
      prevX: -100,
      prevY: -100,
      initialized: false,
      visible: false,
      pressed: false,
    };

    const current = {
      x: -100,
      y: -100,
      scale: 1,
      opacity: 0,
      rotation: 0,
      sandWeight: 1,
      greenWeight: 0,
      mossWeight: 0,
    };

    const target = {
      scale: 1,
      opacity: 0,
      sandWeight: 1,
      greenWeight: 0,
      mossWeight: 0,
    };

    let spinAccumulator = 0;
    let velocityBank = 0;
    let currentMode: CursorMode = "default";
    let currentPalette: CursorPalette = "sand";
    let lastScrollY = window.scrollY;
    let lastPointProbeTime = 0;

    const isElementVisiblyRendered = (el: HTMLElement): boolean => {
      const modalLocked = document.body.classList.contains("modal-lock");
      if (
        modalLocked &&
        !el.closest('[role="dialog"], [data-lenis-prevent], header')
      ) {
        return false;
      }

      let curr: HTMLElement | null = el;
      while (curr && curr !== document.body) {
        const style = window.getComputedStyle(curr);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          parseFloat(style.opacity) < 0.15
        ) {
          return false;
        }
        curr = curr.parentElement;
      }
      return true;
    };

    const getTextGlyphColorAtPoint = (
      rootEl: Element,
      x: number,
      y: number,
      pad = 7
    ): TextColorKind => {
      if (
        rootEl.classList.contains("orion-split-char") ||
        rootEl.classList.contains("orion-split-word")
      ) {
        const r = rootEl.getBoundingClientRect();
        if (
          r.width > 0 &&
          r.height > 0 &&
          x >= r.left - pad &&
          x <= r.right + pad &&
          y >= r.top - pad &&
          y <= r.bottom + pad
        ) {
          return classifyElementTextColor(rootEl);
        }
        return null;
      }

      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if (node.nodeValue && node.nodeValue.trim().length > 0) {
          sharedRange.selectNodeContents(node);
          const rects = sharedRange.getClientRects();
          for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            if (
              r.width > 0 &&
              r.height > 0 &&
              x >= r.left - pad &&
              x <= r.right + pad &&
              y >= r.top - pad &&
              y <= r.bottom + pad
            ) {
              const parentEl = node.parentElement || rootEl;
              return classifyElementTextColor(parentEl);
            }
          }
        }
        node = walker.nextNode();
      }
      return null;
    };

    const detectHoveredTextColorAtPoint = (
      hitEl: Element | null,
      x: number,
      y: number
    ): TextColorKind => {
      // 1. Check direct hit element and its ancestors first
      if (hitEl) {
        const inlineMatch = hitEl.closest(INLINE_TEXT_SELECTOR);
        if (inlineMatch) {
          const kind = getTextGlyphColorAtPoint(inlineMatch, x, y, 8);
          if (kind) return kind;
        }

        const blockMatch = hitEl.closest(BLOCK_TEXT_SELECTOR);
        if (blockMatch) {
          const kind = getTextGlyphColorAtPoint(blockMatch, x, y, 8);
          if (kind) return kind;
        }
      }

      // 2. Check cached text blocks (catches headings/paragraphs inside pointer-events-none overlays across all pages)
      for (let i = 0; i < cachedTextBlocks.length; i++) {
        const block = cachedTextBlocks[i];
        if (!block.isConnected) continue;
        const rect = block.getBoundingClientRect();
        if (
          rect.width <= 0 ||
          rect.height <= 0 ||
          y < rect.top - 8 ||
          y > rect.bottom + 8 ||
          x < rect.left - 8 ||
          x > rect.right + 8
        ) {
          continue;
        }

        if (isElementVisiblyRendered(block)) {
          const kind = getTextGlyphColorAtPoint(block, x, y, 8);
          if (kind) return kind;
        }
      }

      return null;
    };

    const updateTargetVisuals = () => {
      const explicitReduced =
        document.documentElement.dataset.reducedMotion === "true";

      if (!pointer.visible || currentMode === "text") {
        target.opacity = 0;
        target.scale = 1;
        return;
      }

      let baseScale = 1;
      if (!explicitReduced) {
        if (currentMode === "hover") baseScale = 1.46;
        else if (currentMode === "text-hover") baseScale = 1.24;
      }

      target.scale =
        pointer.pressed && !explicitReduced ? baseScale * 0.82 : baseScale;
      target.opacity = 1;

      target.sandWeight = currentPalette === "sand" ? 1 : 0;
      target.greenWeight = currentPalette === "green" ? 1 : 0;
      target.mossWeight = currentPalette === "moss" ? 1 : 0;
    };

    const setCursorState = (nextMode: CursorMode, nextPalette: CursorPalette) => {
      const modeChanged = nextMode !== currentMode;
      const paletteChanged = nextPalette !== currentPalette;

      if (!modeChanged && !paletteChanged) return;

      const isNowActiveGreen = nextPalette !== "sand";

      // Smoothly spin the Orion emblem whenever transitioning between White and Green or changing hover state
      if (paletteChanged) {
        spinAccumulator += isNowActiveGreen ? 180 : 120;
      } else if (modeChanged && nextMode !== "default") {
        spinAccumulator += 140;
      }

      if (nextMode === "text") {
        document.body.classList.remove("orion-cursor-active");
      } else if (currentMode === "text" && pointer.visible) {
        document.body.classList.add("orion-cursor-active");
      }

      currentMode = nextMode;
      currentPalette = nextPalette;
      updateTargetVisuals();
    };

    const resolveTargetState = (
      el: Element | null,
      x: number,
      y: number
    ) => {
      if (!el) {
        setCursorState("default", "sand");
        return;
      }

      // 1. Text inputs and textareas -> restore native text cursor
      if (el.closest(TEXT_INPUT_SELECTOR)) {
        setCursorState("text", currentPalette);
        return;
      }

      // 2. Check surface background (Light Sand/White vs Mint Green vs Dark Moss)
      const explicitThemeEl = el.closest("[data-cursor-theme]");
      const explicitTheme = explicitThemeEl?.getAttribute("data-cursor-theme");
      const isLightSurface =
        explicitTheme === "light" ||
        (explicitTheme !== "dark" && Boolean(el.closest(LIGHT_SURFACE_SELECTOR)));
      const isGreenSurface = Boolean(el.closest(GREEN_SURFACE_SELECTOR));

      // 3. Links, buttons, and interactive elements
      const interactiveEl = el.closest(HOVER_TARGET_SELECTOR);
      if (interactiveEl) {
        if (isLightSurface) {
          setCursorState("hover", "moss");
          return;
        }
        if (isGreenSurface) {
          // Over a green button/surface -> cursor turns White (#EDE5DA)
          setCursorState("hover", "sand");
          return;
        }
        // Check if the interactive element's text under the cursor is green or white
        const textKind =
          getTextGlyphColorAtPoint(interactiveEl, x, y, 10) ||
          classifyElementTextColor(interactiveEl);
        setCursorState(
          "hover",
          textKind === "green-text" ? "sand" : "green"
        );
        return;
      }

      // 4. Text across all pages (White/Sand text -> Green cursor; Green text -> White cursor)
      const textKind = detectHoveredTextColorAtPoint(el, x, y);
      if (textKind === "green-text") {
        setCursorState("text-hover", "sand");
        return;
      }
      if (textKind === "light-text") {
        setCursorState("text-hover", isLightSurface ? "moss" : "green");
        return;
      }

      // 5. Default state on light surface vs green surface vs dark surface
      if (isLightSurface) {
        setCursorState("default", "moss");
      } else {
        setCursorState("default", "sand");
      }
    };

    const renderFrame = () => {
      const totalRot = current.rotation + velocityBank;
      cursorEl.style.transform = `translate3d(${current.x.toFixed(2)}px, ${current.y.toFixed(2)}px, 0) translate3d(-50%, -50%, 0) scale(${current.scale.toFixed(3)}) rotate(${totalRot.toFixed(2)}deg)`;
      cursorEl.style.opacity = current.opacity.toFixed(3);

      // Smoothly cross-fade and micro-scale the Sand, Green, and Moss logo layers
      const sandScale = 0.88 + 0.12 * current.sandWeight;
      const greenScale = 0.88 + 0.12 * current.greenWeight;
      const mossScale = 0.88 + 0.12 * current.mossWeight;

      sandGroupEl.style.opacity = current.sandWeight.toFixed(3);
      sandGroupEl.style.transform = `scale(${sandScale.toFixed(3)})`;

      greenGroupEl.style.opacity = current.greenWeight.toFixed(3);
      greenGroupEl.style.transform = `scale(${greenScale.toFixed(3)})`;

      mossGroupEl.style.opacity = current.mossWeight.toFixed(3);
      mossGroupEl.style.transform = `scale(${mossScale.toFixed(3)})`;
    };

    const onMouseMove = (e: MouseEvent) => {
      const prevX = pointer.initialized ? pointer.x : e.clientX;
      const prevY = pointer.initialized ? pointer.y : e.clientY;
      const moveDx = e.clientX - prevX;
      const moveDy = e.clientY - prevY;
      const moveDist = Math.hypot(moveDx, moveDy);

      pointer.prevX = prevX;
      pointer.prevY = prevY;
      pointer.x = e.clientX;
      pointer.y = e.clientY;

      if (!pointer.initialized) {
        pointer.initialized = true;
        current.x = e.clientX;
        current.y = e.clientY;
      }

      if (!pointer.visible) {
        pointer.visible = true;
        if (currentMode !== "text") {
          document.body.classList.add("orion-cursor-active");
        }
        updateTargetVisuals();
      }

      // Feed smooth rotational momentum from cursor glide
      spinAccumulator += Math.min(moveDist * 0.28, 14);

      const now = performance.now();
      if (now - lastPointProbeTime > 32) {
        lastPointProbeTime = now;
        const hitEl =
          e.target instanceof Element
            ? e.target
            : document.elementFromPoint(e.clientX, e.clientY);
        resolveTargetState(hitEl, e.clientX, e.clientY);
      }
    };

    const onScroll = () => {
      if (!pointer.initialized || !pointer.visible) return;
      const sy = window.scrollY;
      const dy = sy - lastScrollY;
      lastScrollY = sy;

      // Smoothly rotate cursor on scroll
      spinAccumulator += Math.max(-18, Math.min(18, dy * 0.32));

      // Re-probe element under stationary cursor during scroll
      const now = performance.now();
      if (now - lastPointProbeTime > 40) {
        lastPointProbeTime = now;
        const hitEl = document.elementFromPoint(pointer.x, pointer.y);
        resolveTargetState(hitEl, pointer.x, pointer.y);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      pointer.pressed = true;
      spinAccumulator += 90;
      updateTargetVisuals();
    };

    const onMouseUp = () => {
      if (!pointer.pressed) return;
      pointer.pressed = false;
      updateTargetVisuals();
    };

    const hideCursor = () => {
      if (!pointer.visible) return;
      pointer.visible = false;
      pointer.pressed = false;
      document.body.classList.remove("orion-cursor-active");
      updateTargetVisuals();
    };

    const onMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        hideCursor();
      }
    };

    const onTick = () => {
      if (!pointer.initialized) return;

      const explicitReduced =
        document.documentElement.dataset.reducedMotion === "true";

      if (explicitReduced) {
        current.x = pointer.x;
        current.y = pointer.y;
        current.scale = target.scale;
        current.opacity = target.opacity;
        current.rotation = 0;
        current.sandWeight = target.sandWeight;
        current.greenWeight = target.greenWeight;
        current.mossWeight = target.mossWeight;
        velocityBank = 0;
        renderFrame();
        return;
      }

      // Frame-rate independent exponential smoothing synchronized with GSAP & Lenis ticker
      const dt = Math.min(gsap.ticker.deltaRatio(60), 3);

      // Gentle continuous ambient rotation while hovering text or interactive targets
      if (pointer.visible && currentMode === "hover") {
        spinAccumulator += 0.95 * dt;
      } else if (pointer.visible && currentMode === "text-hover") {
        spinAccumulator += 0.65 * dt;
      }

      const posFactor = 1 - Math.pow(1 - 0.26, dt);
      const scaleFactor = 1 - Math.pow(1 - 0.18, dt);
      const opacityFactor = 1 - Math.pow(1 - 0.24, dt);
      const rotFactor = 1 - Math.pow(1 - 0.14, dt);
      const colorFactor = 1 - Math.pow(1 - 0.18, dt);

      const dx = pointer.x - current.x;
      const dy = pointer.y - current.y;
      const ds = target.scale - current.scale;
      const doP = target.opacity - current.opacity;
      const dRot = spinAccumulator - current.rotation;
      const dSand = target.sandWeight - current.sandWeight;
      const dGreen = target.greenWeight - current.greenWeight;
      const dMoss = target.mossWeight - current.mossWeight;

      // Subtle directional bank based on horizontal velocity
      const targetBank = Math.max(-16, Math.min(16, dx * 0.38));
      velocityBank += (targetBank - velocityBank) * rotFactor;

      if (
        Math.abs(dx) > 0.01 ||
        Math.abs(dy) > 0.01 ||
        Math.abs(ds) > 0.001 ||
        Math.abs(doP) > 0.001 ||
        Math.abs(dRot) > 0.02 ||
        Math.abs(dSand) > 0.002 ||
        Math.abs(dGreen) > 0.002 ||
        Math.abs(dMoss) > 0.002 ||
        Math.abs(velocityBank) > 0.02
      ) {
        current.x += dx * posFactor;
        current.y += dy * posFactor;
        current.scale += ds * scaleFactor;
        current.opacity += doP * opacityFactor;
        current.rotation += dRot * rotFactor;
        current.sandWeight += dSand * colorFactor;
        current.greenWeight += dGreen * colorFactor;
        current.mossWeight += dMoss * colorFactor;
        renderFrame();
      }
    };

    gsap.ticker.add(onTick);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.addEventListener("mouseout", onMouseOut, { passive: true });
    document.addEventListener("mouseleave", hideCursor, { passive: true });
    window.addEventListener("blur", hideCursor);

    return () => {
      if (mutationTimer) clearTimeout(mutationTimer);
      observer.disconnect();
      refreshBlocksRef.current = null;
      gsap.ticker.remove(onTick);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("mouseleave", hideCursor);
      window.removeEventListener("blur", hideCursor);
      document.body.classList.remove("orion-cursor-active");
    };
  }, [isFinePointer]);

  if (!isFinePointer) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="fixed top-0 left-0 w-[28px] h-[28px] pointer-events-none z-[9999] select-none"
      style={{
        transform:
          "translate3d(-100px, -100px, 0) translate3d(-50%, -50%, 0) scale(1) rotate(0deg)",
        opacity: 0,
        willChange: "transform, opacity",
        zIndex: 99999,
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 100 100"
        width="28"
        height="28"
        fill="none"
        shapeRendering="geometricPrecision"
        className="w-full h-full block overflow-visible"
      >
        <defs>
          <linearGradient
            id="orion-cursor-green-grad"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#7EC1B6" />
            <stop offset="52%" stopColor="#62AA9E" />
            <stop offset="100%" stopColor="#1E5650" />
          </linearGradient>
        </defs>

        {/* 1. Default Sand / White Orion Logo (#EDE5DA) */}
        <g
          ref={sandGroupRef}
          fill="#EDE5DA"
          stroke="#0d2828"
          strokeWidth="0.8"
          paintOrder="stroke fill"
          fillRule="evenodd"
          clipRule="evenodd"
          style={{
            opacity: 1,
            transformOrigin: "50px 50px",
            filter: "drop-shadow(0 2px 6px rgba(8, 26, 26, 0.45))",
          }}
        >
          <path d={ORION_MARK_ARCH_PATH} />
          <path d={ORION_MARK_WAVES_PATH} />
        </g>

        {/* 2. Active Orion Green Logo (Hovering White Text & Light-Text Interactive Elements) */}
        <g
          ref={greenGroupRef}
          fill="url(#orion-cursor-green-grad)"
          stroke="#153D3D"
          strokeWidth="1.2"
          paintOrder="stroke fill"
          fillRule="evenodd"
          clipRule="evenodd"
          style={{
            opacity: 0,
            transformOrigin: "50px 50px",
            filter: "drop-shadow(0 2px 8px rgba(8, 26, 26, 0.6))",
          }}
        >
          <path d={ORION_MARK_ARCH_PATH} />
          <path d={ORION_MARK_WAVES_PATH} />
        </g>

        {/* 3. Deep Moss Green Logo (#153D3D — Hovering Light Sand / White Surfaces) */}
        <g
          ref={mossGroupRef}
          fill="#153D3D"
          stroke="#62AA9E"
          strokeWidth="1.1"
          paintOrder="stroke fill"
          fillRule="evenodd"
          clipRule="evenodd"
          style={{
            opacity: 0,
            transformOrigin: "50px 50px",
            filter: "drop-shadow(0 2px 6px rgba(8, 26, 26, 0.3))",
          }}
        >
          <path d={ORION_MARK_ARCH_PATH} />
          <path d={ORION_MARK_WAVES_PATH} />
        </g>
      </svg>
    </div>
  );
}
