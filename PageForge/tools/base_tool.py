"""
Base tool class with dry-run support.
All tools inherit from BaseTool and implement _execute() method.
"""
from abc import ABC, abstractmethod
from typing import Any, Dict, Optional
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class BaseTool(ABC):
    """
    Abstract base class for all tools.

    Key features:
    - dry_run mode (default True for safety)
    - Input validation
    - Mock response generation
    - Execution logging
    """

    def __init__(self, dry_run: bool = True):
        """
        Args:
            dry_run: If True, validate inputs but don't execute real operations.
                     Return mock responses instead. Default True for safety.
        """
        self.dry_run = dry_run
        self.execution_count = 0
        self.last_execution_time: Optional[datetime] = None

    def execute(self, *args, **kwargs) -> Dict[str, Any]:
        """
        Main execution method. Handles validation, dry-run, and logging.

        Returns:
            Dict with:
                - success (bool)
                - data (Any): Result data
                - dry_run (bool): Whether this was a dry-run
                - error (str): Error message if failed
        """
        self.execution_count += 1
        self.last_execution_time = datetime.now(timezone.utc)

        try:
            # Step 1: Validate inputs
            validation_result = self._validate(*args, **kwargs)
            if not validation_result['valid']:
                return {
                    'success': False,
                    'error': validation_result['error'],
                    'dry_run': self.dry_run
                }

            # Step 2: Execute (real or mock)
            if self.dry_run:
                logger.info(f"[DRY-RUN] {self.__class__.__name__}.execute() called with args={args}, kwargs={kwargs}")
                result = self._generate_mock_response(*args, **kwargs)
                result['dry_run'] = True
            else:
                result = self._execute(*args, **kwargs)
                result['dry_run'] = False

            result['success'] = True
            return result

        except Exception as e:
            logger.error(f"{self.__class__.__name__} execution failed: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'dry_run': self.dry_run
            }

    def _validate(self, *args, **kwargs) -> Dict[str, Any]:
        """
        Validate inputs before execution.
        Override in subclass for custom validation.

        Returns:
            Dict with:
                - valid (bool)
                - error (str): Error message if invalid
        """
        return {'valid': True, 'error': None}

    @abstractmethod
    def _execute(self, *args, **kwargs) -> Dict[str, Any]:
        """
        Real execution logic. Must be implemented by subclass.

        Returns:
            Dict with result data (success key will be added by execute())
        """
        pass

    @abstractmethod
    def _generate_mock_response(self, *args, **kwargs) -> Dict[str, Any]:
        """
        Generate mock response for dry-run mode.
        Must be implemented by subclass.

        Returns:
            Dict with mock data matching _execute() return structure
        """
        pass
