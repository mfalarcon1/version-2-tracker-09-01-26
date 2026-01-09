"""
Stock Data Service - Historical Stock Data Integration using yfinance

This module provides a robust and modular solution for fetching historical
stock data from Yahoo Finance. It includes comprehensive error handling,
data cleaning, and a production-ready API.

Dependencies:
    - yfinance: Yahoo Finance market data downloader
    - pandas: Data manipulation and analysis library

Installation:
    pip install yfinance pandas

Author: Investment Tracker
Date: 2026-01-09
Version: 1.0.0
"""

import logging
from typing import Optional, Literal
from datetime import datetime

import pandas as pd
import yfinance as yf

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class StockDataError(Exception):
    """Base exception for stock data related errors."""
    pass


class InvalidTickerError(StockDataError):
    """Raised when the provided ticker symbol is invalid or not found."""
    
    def __init__(self, ticker: str, message: str = None):
        self.ticker = ticker
        self.message = message or f"Invalid or not found ticker symbol: {ticker}"
        super().__init__(self.message)


class NetworkError(StockDataError):
    """Raised when there is a network connection issue."""
    
    def __init__(self, message: str = "Network connection error. Please check your internet connection."):
        self.message = message
        super().__init__(self.message)


class NoDataError(StockDataError):
    """Raised when no data is available for the specified parameters."""
    
    def __init__(self, ticker: str, period: str, message: str = None):
        self.ticker = ticker
        self.period = period
        self.message = message or f"No data available for {ticker} with period {period}"
        super().__init__(self.message)


# Type alias for valid period values
PeriodType = Literal["1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max"]
IntervalType = Literal["1m", "2m", "5m", "15m", "30m", "60m", "90m", "1h", "1d", "5d", "1wk", "1mo", "3mo"]


class StockDataService:
    """
    A service class for fetching and processing historical stock data.
    
    This class provides methods to retrieve historical stock data from Yahoo Finance,
    with built-in data cleaning, validation, and comprehensive error handling.
    
    Attributes:
        VALID_PERIODS (tuple): Valid period values for data retrieval.
        VALID_INTERVALS (tuple): Valid interval values for data retrieval.
    
    Example:
        >>> service = StockDataService()
        >>> df = service.get_historical_data("AAPL", period="1y", interval="1d")
        >>> print(df.head())
    """
    
    VALID_PERIODS = ("1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max")
    VALID_INTERVALS = ("1m", "2m", "5m", "15m", "30m", "60m", "90m", "1h", "1d", "5d", "1wk", "1mo", "3mo")
    
    def __init__(self, timeout: int = 10):
        """
        Initialize the StockDataService.
        
        Args:
            timeout (int): Request timeout in seconds. Defaults to 10.
        """
        self.timeout = timeout
        logger.info("StockDataService initialized")
    
    def _validate_parameters(self, ticker: str, period: str, interval: str) -> None:
        """
        Validate input parameters.
        
        Args:
            ticker (str): Stock ticker symbol.
            period (str): Time period for historical data.
            interval (str): Data interval.
        
        Raises:
            ValueError: If any parameter is invalid.
        """
        if not ticker or not isinstance(ticker, str):
            raise ValueError("Ticker must be a non-empty string")
        
        if period not in self.VALID_PERIODS:
            raise ValueError(
                f"Invalid period '{period}'. Valid options: {', '.join(self.VALID_PERIODS)}"
            )
        
        if interval not in self.VALID_INTERVALS:
            raise ValueError(
                f"Invalid interval '{interval}'. Valid options: {', '.join(self.VALID_INTERVALS)}"
            )
    
    def _clean_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Clean and normalize the DataFrame.
        
        This method:
        - Resets the index to make Date a column
        - Renames columns to standard format
        - Removes any rows with NaN values
        - Ensures proper data types
        - Sorts by date ascending
        
        Args:
            df (pd.DataFrame): Raw DataFrame from yfinance.
        
        Returns:
            pd.DataFrame: Cleaned DataFrame with columns: Date, Open, High, Low, Close, Volume.
        """
        # Reset index to make Date a column
        df = df.reset_index()
        
        # Standardize column names
        column_mapping = {
            'Date': 'Date',
            'Datetime': 'Date',
            'Open': 'Open',
            'High': 'High',
            'Low': 'Low',
            'Close': 'Close',
            'Adj Close': 'Adj_Close',
            'Volume': 'Volume'
        }
        
        df = df.rename(columns=column_mapping)
        
        # Select only the required columns
        required_columns = ['Date', 'Open', 'High', 'Low', 'Close', 'Volume']
        available_columns = [col for col in required_columns if col in df.columns]
        df = df[available_columns]
        
        # Normalize Date column
        if 'Date' in df.columns:
            df['Date'] = pd.to_datetime(df['Date']).dt.normalize()
        
        # Remove rows with NaN values
        df = df.dropna()
        
        # Ensure numeric types for price columns
        numeric_columns = ['Open', 'High', 'Low', 'Close', 'Volume']
        for col in numeric_columns:
            if col in df.columns:
                df[col] = pd.to_numeric(df[col], errors='coerce')
        
        # Sort by date ascending
        df = df.sort_values('Date', ascending=True).reset_index(drop=True)
        
        # Round price columns to 2 decimal places
        price_columns = ['Open', 'High', 'Low', 'Close']
        for col in price_columns:
            if col in df.columns:
                df[col] = df[col].round(2)
        
        # Ensure Volume is integer
        if 'Volume' in df.columns:
            df['Volume'] = df['Volume'].astype('int64')
        
        return df
    
    def get_historical_data(
        self,
        ticker: str,
        period: str = "1y",
        interval: str = "1d",
        raise_on_error: bool = True
    ) -> Optional[pd.DataFrame]:
        """
        Fetch historical stock data for a given ticker.
        
        This method retrieves historical OHLCV (Open, High, Low, Close, Volume) data
        from Yahoo Finance, cleans it, and returns a normalized DataFrame.
        
        Args:
            ticker (str): The stock symbol (e.g., "AAPL", "TSLA", "GOOGL").
            period (str): The time range for historical data. 
                Valid options: "1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max".
                Defaults to "1y".
            interval (str): The data interval/frequency.
                Valid options: "1m", "2m", "5m", "15m", "30m", "60m", "90m", "1h", "1d", "5d", "1wk", "1mo", "3mo".
                Defaults to "1d".
            raise_on_error (bool): If True, raises exceptions on errors.
                If False, returns None on errors. Defaults to True.
        
        Returns:
            pd.DataFrame: A cleaned DataFrame with columns:
                - Date (datetime): The date of the data point
                - Open (float): Opening price
                - High (float): Highest price
                - Low (float): Lowest price
                - Close (float): Closing price
                - Volume (int): Trading volume
            Returns None if raise_on_error is False and an error occurs.
        
        Raises:
            InvalidTickerError: If the ticker symbol is invalid or not found.
            NetworkError: If there is a network connection issue.
            NoDataError: If no data is available for the specified parameters.
            ValueError: If input parameters are invalid.
        
        Example:
            >>> service = StockDataService()
            >>> df = service.get_historical_data("AAPL", period="1mo", interval="1d")
            >>> print(df.head())
                        Date    Open    High     Low   Close     Volume
            0     2024-12-10  246.31  248.00  245.80  247.96   45123456
            1     2024-12-11  248.00  249.50  247.20  248.92   42345678
            ...
        """
        # Normalize ticker to uppercase
        ticker = ticker.upper().strip()
        
        logger.info(f"Fetching historical data for {ticker} (period={period}, interval={interval})")
        
        try:
            # Validate parameters
            self._validate_parameters(ticker, period, interval)
            
            # Create ticker object
            stock = yf.Ticker(ticker)
            
            # Fetch historical data
            df = stock.history(period=period, interval=interval, timeout=self.timeout)
            
            # Check if data is empty
            if df is None or df.empty:
                error_msg = f"No historical data found for ticker '{ticker}'"
                logger.warning(error_msg)
                if raise_on_error:
                    raise NoDataError(ticker, period, error_msg)
                return None
            
            # Validate that we got valid stock data (check if it's a real ticker)
            # Invalid tickers often return empty dataframes or have all zeros
            if df['Close'].sum() == 0:
                error_msg = f"Invalid ticker symbol or no trading data: {ticker}"
                logger.warning(error_msg)
                if raise_on_error:
                    raise InvalidTickerError(ticker, error_msg)
                return None
            
            # Clean the DataFrame
            cleaned_df = self._clean_dataframe(df)
            
            logger.info(f"Successfully fetched {len(cleaned_df)} records for {ticker}")
            
            return cleaned_df
            
        except ValueError as e:
            logger.error(f"Validation error: {e}")
            if raise_on_error:
                raise
            return None
            
        except (ConnectionError, TimeoutError) as e:
            error_msg = f"Network error while fetching data for {ticker}: {str(e)}"
            logger.error(error_msg)
            if raise_on_error:
                raise NetworkError(error_msg)
            return None
            
        except Exception as e:
            # Check for common yfinance errors
            error_str = str(e).lower()
            
            if "no data found" in error_str or "no price data" in error_str:
                logger.warning(f"No data available for {ticker}")
                if raise_on_error:
                    raise InvalidTickerError(ticker, f"No price data found for {ticker}")
                return None
            
            if "connection" in error_str or "timeout" in error_str or "network" in error_str:
                logger.error(f"Network error: {e}")
                if raise_on_error:
                    raise NetworkError(str(e))
                return None
            
            # Unknown error
            logger.error(f"Unexpected error fetching data for {ticker}: {e}")
            if raise_on_error:
                raise StockDataError(f"Failed to fetch data for {ticker}: {str(e)}")
            return None
    
    def get_multiple_stocks(
        self,
        tickers: list[str],
        period: str = "1y",
        interval: str = "1d"
    ) -> dict[str, Optional[pd.DataFrame]]:
        """
        Fetch historical data for multiple stocks.
        
        Args:
            tickers (list[str]): List of stock symbols.
            period (str): Time period for historical data. Defaults to "1y".
            interval (str): Data interval. Defaults to "1d".
        
        Returns:
            dict[str, Optional[pd.DataFrame]]: Dictionary mapping ticker to DataFrame.
                Values are None if fetching failed for that ticker.
        
        Example:
            >>> service = StockDataService()
            >>> data = service.get_multiple_stocks(["AAPL", "GOOGL", "TSLA"])
            >>> for ticker, df in data.items():
            ...     if df is not None:
            ...         print(f"{ticker}: {len(df)} records")
        """
        results = {}
        
        for ticker in tickers:
            try:
                df = self.get_historical_data(
                    ticker=ticker,
                    period=period,
                    interval=interval,
                    raise_on_error=False
                )
                results[ticker.upper()] = df
            except Exception as e:
                logger.error(f"Failed to fetch {ticker}: {e}")
                results[ticker.upper()] = None
        
        return results
    
    def get_latest_price(self, ticker: str) -> Optional[dict]:
        """
        Get the latest price information for a stock.
        
        Args:
            ticker (str): Stock ticker symbol.
        
        Returns:
            dict: Dictionary with latest price info including:
                - ticker: Stock symbol
                - price: Current/latest closing price
                - change: Price change from previous close
                - change_percent: Percentage change
                - volume: Latest volume
                - timestamp: Data timestamp
            Returns None if fetching fails.
        
        Example:
            >>> service = StockDataService()
            >>> info = service.get_latest_price("AAPL")
            >>> print(f"AAPL: ${info['price']:.2f} ({info['change_percent']:+.2f}%)")
        """
        try:
            df = self.get_historical_data(ticker, period="5d", interval="1d", raise_on_error=False)
            
            if df is None or len(df) < 2:
                return None
            
            latest = df.iloc[-1]
            previous = df.iloc[-2]
            
            price = float(latest['Close'])
            prev_price = float(previous['Close'])
            change = price - prev_price
            change_percent = (change / prev_price) * 100 if prev_price != 0 else 0
            
            return {
                'ticker': ticker.upper(),
                'price': round(price, 2),
                'change': round(change, 2),
                'change_percent': round(change_percent, 2),
                'volume': int(latest['Volume']),
                'timestamp': latest['Date'].isoformat() if hasattr(latest['Date'], 'isoformat') else str(latest['Date'])
            }
            
        except Exception as e:
            logger.error(f"Failed to get latest price for {ticker}: {e}")
            return None


# Example usage and testing
if __name__ == "__main__":
    print("=" * 60)
    print("Stock Data Service - Example Usage")
    print("=" * 60)
    print()
    
    # Instantiate the service
    service = StockDataService()
    
    # Example 1: Fetch historical data for Tesla (TSLA)
    print("📈 Fetching historical data for TSLA (Tesla)...")
    print("-" * 40)
    
    try:
        tsla_data = service.get_historical_data(
            ticker="TSLA",
            period="1y",
            interval="1d"
        )
        
        if tsla_data is not None:
            print(f"✅ Successfully fetched {len(tsla_data)} records")
            print()
            print("First 5 rows:")
            print(tsla_data.head().to_string(index=False))
            print()
            print("Last 5 rows:")
            print(tsla_data.tail().to_string(index=False))
            print()
            
            # Basic statistics
            print("📊 Basic Statistics:")
            print("-" * 40)
            print(f"  Date Range: {tsla_data['Date'].min().date()} to {tsla_data['Date'].max().date()}")
            print(f"  Min Price:  ${tsla_data['Close'].min():.2f}")
            print(f"  Max Price:  ${tsla_data['Close'].max():.2f}")
            print(f"  Avg Price:  ${tsla_data['Close'].mean():.2f}")
            print(f"  Avg Volume: {tsla_data['Volume'].mean():,.0f}")
        else:
            print("❌ Failed to fetch TSLA data")
            
    except InvalidTickerError as e:
        print(f"❌ Invalid ticker: {e}")
    except NetworkError as e:
        print(f"❌ Network error: {e}")
    except StockDataError as e:
        print(f"❌ Error: {e}")
    
    print()
    print("=" * 60)
    
    # Example 2: Get latest price
    print()
    print("💰 Getting latest price for TSLA...")
    print("-" * 40)
    
    latest = service.get_latest_price("TSLA")
    if latest:
        sign = "+" if latest['change'] >= 0 else ""
        print(f"  Ticker:  {latest['ticker']}")
        print(f"  Price:   ${latest['price']:.2f}")
        print(f"  Change:  {sign}${latest['change']:.2f} ({sign}{latest['change_percent']:.2f}%)")
        print(f"  Volume:  {latest['volume']:,}")
    else:
        print("❌ Failed to get latest price")
    
    print()
    print("=" * 60)
    
    # Example 3: Multiple stocks
    print()
    print("📊 Fetching data for multiple stocks...")
    print("-" * 40)
    
    tickers = ["AAPL", "GOOGL", "MSFT"]
    multi_data = service.get_multiple_stocks(tickers, period="1mo")
    
    for ticker, df in multi_data.items():
        if df is not None:
            latest_close = df.iloc[-1]['Close']
            print(f"  {ticker}: ${latest_close:.2f} ({len(df)} records)")
        else:
            print(f"  {ticker}: Failed to fetch")
    
    print()
    print("=" * 60)
    print("✅ Example complete!")
